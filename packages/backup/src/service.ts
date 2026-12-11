import { decodeArchive, encodeArchive, DEFAULT_KDF } from './archive';
import { sha256Hex } from './encoding';
import { BACKUP_DEFERRED_COLUMNS, BACKUP_DELETE_ORDER, BACKUP_TABLES, normaliseSqlValue, safeRelativePath, tableDefinition } from './tables';
import {
  BackupError,
  type BackupManifest,
  type BackupMediaEntry,
  type BackupPorts,
  type BackupSummary,
  type DatabaseSnapshot,
  type DatabaseTable,
} from './types';

const APP_VERSION = '0.0.1';
const PLACEHOLDER_DIGEST = 'pending';

type SqlValue = string | number | null;

function validatePassphrase(passphrase: string): void {
  if (typeof passphrase !== 'string' || passphrase.length < 8 || passphrase.length > 1024) {
    throw new BackupError('VALIDATION_FAILED', '备份口令需要 8 到 1024 个字符');
  }
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}

async function schemaVersion(ports: BackupPorts): Promise<number> {
  const row = await ports.store.all<{ version: number | string }>(
    'SELECT MAX(version) AS version FROM schema_migration',
  );
  const version = Number(row[0]?.version ?? 0);
  if (!Number.isSafeInteger(version) || version < 1) {
    throw new BackupError('STORE_FAILED', '本地数据库没有可用的 schema 版本');
  }
  return version;
}

async function museumInfo(ports: BackupPorts): Promise<{ id: string; name: string; profileId: string }> {
  const rows = await ports.store.all<{ id: string; name: string; profile_id: string }>(
    'SELECT id, name, local_profile_id AS profile_id FROM museum WHERE deleted_at IS NULL ORDER BY created_at ASC LIMIT 1',
  );
  const museum = rows[0];
  if (!museum) throw new BackupError('STORE_FAILED', '本地博物馆尚未建立，无法导出备份');
  return { id: museum.id, name: museum.name, profileId: museum.profile_id };
}

async function captureDatabase(ports: BackupPorts): Promise<DatabaseSnapshot> {
  const version = await schemaVersion(ports);
  const tables: Record<string, DatabaseTable> = {};
  for (const definition of BACKUP_TABLES) {
    const rows = await ports.store.all<Record<string, unknown>>(
      `SELECT ${definition.columns.join(', ')} FROM ${definition.name}`,
    );
    tables[definition.name] = {
      columns: [...definition.columns],
      rows: rows.map((row) => definition.columns.map((column) => normaliseSqlValue(row[column]))),
    };
  }
  return { schemaVersion: version, tables };
}

async function mediaEntries(ports: BackupPorts): Promise<{
  readonly manifest: BackupManifest['media'];
  readonly bytes: ReadonlyMap<string, Uint8Array>;
}> {
  const rows = await ports.store.all<{
    id: string;
    local_relative_path: string;
    mime_type: string;
    byte_size: number | string;
    content_hash_sha256: string;
  }>(
    `SELECT id, local_relative_path, mime_type, byte_size, content_hash_sha256
     FROM media_asset
     WHERE deleted_at IS NULL AND lifecycle_state = 'active'`,
  );
  const manifest: BackupMediaEntry[] = [];
  const bytes = new Map<string, Uint8Array>();
  for (const row of rows) {
    const relativePath = safeRelativePath(row.local_relative_path);
    const file = await ports.media.read(relativePath);
    if (!file) throw new BackupError('VALIDATION_FAILED', `备份缺少媒体文件：${row.id}`);
    if (file.length !== Number(row.byte_size) || sha256Hex(file) !== row.content_hash_sha256) {
      throw new BackupError('VALIDATION_FAILED', `媒体文件哈希与数据库不一致：${row.id}`);
    }
    manifest.push({
      assetId: row.id,
      relativePath,
      mimeType: row.mime_type,
      byteSize: file.length,
      sha256: row.content_hash_sha256,
    });
    bytes.set(`media/${row.id}`, file);
  }
  return { manifest, bytes };
}

function validateDatabaseSnapshot(value: unknown, expectedSchema: number): DatabaseSnapshot {
  if (!value || typeof value !== 'object') throw new BackupError('VALIDATION_FAILED', '备份数据库快照无效');
  const snapshot = value as { schemaVersion?: unknown; tables?: unknown };
  const legacy = snapshot.schemaVersion === 1 && expectedSchema === 2;
  if (snapshot.schemaVersion !== expectedSchema && !legacy) {
    throw new BackupError('UNSUPPORTED', '备份的 schema 版本与当前应用不兼容');
  }
  if (!snapshot.tables || typeof snapshot.tables !== 'object') {
    throw new BackupError('VALIDATION_FAILED', '备份数据库快照缺少表数据');
  }
  const tables = snapshot.tables as Record<string, unknown>;
  for (const definition of BACKUP_TABLES) {
    if (legacy && (definition.name === 'travel_event' || definition.name === 'place_visit')) {
      if (tables[definition.name] !== undefined) throw new BackupError('VALIDATION_FAILED', '旧版备份不应包含旅行新表');
      tables[definition.name] = { columns: [...definition.columns], rows: [] };
    }
    const table = tables[definition.name] as { columns?: unknown; rows?: unknown } | undefined;
    if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) {
      throw new BackupError('VALIDATION_FAILED', `备份缺少表：${definition.name}`);
    }
    if (table.columns.length !== definition.columns.length ||
        table.columns.some((column, index) => column !== definition.columns[index])) {
      throw new BackupError('VALIDATION_FAILED', `备份表结构不匹配：${definition.name}`);
    }
    if (table.rows.some((row) => !Array.isArray(row) || row.length !== definition.columns.length)) {
      throw new BackupError('VALIDATION_FAILED', `备份表行格式无效：${definition.name}`);
    }
  }
  if (Object.keys(tables).some((name) => !BACKUP_TABLES.some((definition) => definition.name === name))) {
    throw new BackupError('VALIDATION_FAILED', '备份包含未知表');
  }
  return { schemaVersion: expectedSchema, tables: tables as DatabaseSnapshot['tables'] };
}

function recordOperation(ports: BackupPorts, input: {
  type: 'export' | 'restore';
  schemaVersion: number;
  summary: BackupSummary;
  containerHash: string;
  startedAt: number;
}): Promise<void> {
  return ports.store.transaction(async () => {
    await ports.store.run(
      `INSERT INTO backup_operation
       (id, operation_type, format_version, schema_version, status, record_count, media_count, media_bytes,
        container_hash_sha256, error_code, started_at, completed_at)
       VALUES (?, ?, ?, ?, 'succeeded', ?, ?, ?, ?, NULL, ?, ?)`,
      [
        ports.newId(), input.type, 1, input.schemaVersion, input.summary.records,
        input.summary.media, input.summary.mediaBytes, input.containerHash,
        input.startedAt, ports.now(),
      ],
    );
  });
}

async function applyDatabaseSnapshot(ports: BackupPorts, snapshot: DatabaseSnapshot): Promise<void> {
  await ports.store.transaction(async () => {
    for (const name of BACKUP_DELETE_ORDER) {
      // Keep the target dialect's reviewed migration checksums, including V1->V2 upgrades.
      if (name !== 'schema_migration') await ports.store.run(`DELETE FROM ${name}`);
    }

    const deferred = new Map<string, Map<string, SqlValue>>();
    for (const definition of BACKUP_TABLES) {
      if (definition.name === 'schema_migration') continue;
      const table = snapshot.tables[definition.name];
      if (!table) throw new BackupError('VALIDATION_FAILED', `Missing table in snapshot: ${definition.name}`);
      const primaryIndex = definition.columns.indexOf(definition.primaryKey);
      if (primaryIndex < 0) throw new BackupError('VALIDATION_FAILED', `Missing primary key: ${definition.primaryKey}`);
      const deferredColumns = BACKUP_DEFERRED_COLUMNS.filter((column) => column.table === definition.name);
      for (const row of table.rows) {
        const values = [...row] as SqlValue[];
        for (const column of deferredColumns) {
          const index = definition.columns.indexOf(column.column);
          const value = values[index] ?? null;
          if (value !== null) {
            let byId = deferred.get(definition.name);
            if (!byId) {
              byId = new Map();
              deferred.set(definition.name, byId);
            }
            byId.set(String(values[primaryIndex]), value);
          }
          values[index] = null;
        }
        await ports.store.run(
          `INSERT INTO ${definition.name} (${definition.columns.join(', ')}) VALUES (${placeholders(values.length)})`,
          values,
        );
      }
    }

    for (const column of BACKUP_DEFERRED_COLUMNS) {
      const definition = tableDefinition(column.table);
      const values = deferred.get(column.table);
      if (!values) continue;
      for (const [primaryKey, value] of values) {
        await ports.store.run(
          `UPDATE ${column.table} SET ${column.column} = ? WHERE ${column.primaryKey} = ?`,
          [value, primaryKey],
        );
        void definition;
      }
    }
  });
}

function summaryOf(manifest: BackupManifest, containerSha256: string): BackupSummary {
  return {
    containerVersion: manifest.containerVersion,
    schemaVersion: manifest.schemaVersion,
    createdAt: manifest.createdAt,
    museumName: manifest.museum.name,
    records: manifest.counts.records,
    media: manifest.counts.media,
    mediaBytes: manifest.counts.mediaBytes,
    containerSha256,
    tables: manifest.counts.tables,
  };
}

export interface BackupService {
  exportBackup(passphrase: string): Promise<{ bytes: Uint8Array; summary: BackupSummary }>;
  inspectBackup(container: Uint8Array, passphrase: string): Promise<BackupSummary>;
  restoreBackup(container: Uint8Array, passphrase: string): Promise<BackupSummary>;
}

export function createBackupService(ports: BackupPorts): BackupService {
  return {
    async exportBackup(passphrase) {
      validatePassphrase(passphrase);
      const startedAt = ports.now();
      const captured = await ports.store.transaction(async () => ({
        database: await captureDatabase(ports),
        media: await mediaEntries(ports),
        museum: await museumInfo(ports),
      }));

      const tables: Record<string, number> = {};
      for (const definition of BACKUP_TABLES) {
        tables[definition.name] = captured.database.tables[definition.name]?.rows.length ?? 0;
      }
      const records = BACKUP_TABLES
        .filter((definition) => definition.name !== 'schema_migration' && definition.name !== 'backup_operation')
        .reduce((total, definition) => total + (tables[definition.name] ?? 0), 0);
      const mediaBytes = captured.media.manifest.reduce((total, entry) => total + entry.byteSize, 0);

      const manifest: BackupManifest = {
        format: 'lifemuseum-backup',
        containerVersion: 1,
        schemaVersion: captured.database.schemaVersion,
        createdAt: startedAt,
        appVersion: APP_VERSION,
        museum: captured.museum,
        counts: { tables, records, media: captured.media.manifest.length, mediaBytes },
        media: captured.media.manifest,
        payloadDigest: PLACEHOLDER_DIGEST,
      };

      const encoded = await encodeArchive({
        manifest,
        database: captured.database,
        media: captured.media.bytes,
        passphrase,
        randomBytes: ports.randomBytes,
        kdf: { t: ports.kdf?.t ?? DEFAULT_KDF.t, m: ports.kdf?.m ?? DEFAULT_KDF.m, p: ports.kdf?.p ?? DEFAULT_KDF.p },
        onProgress: ports.onProgress,
      });
      const containerHash = sha256Hex(encoded.bytes);
      const summary = summaryOf(manifest, containerHash);
      await recordOperation(ports, {
        type: 'export',
        schemaVersion: captured.database.schemaVersion,
        summary,
        containerHash,
        startedAt,
      });
      return { bytes: encoded.bytes, summary };
    },

    async inspectBackup(container, passphrase) {
      validatePassphrase(passphrase);
      const decoded = await decodeArchive({
        container,
        passphrase,
        limits: ports.limits,
        onProgress: ports.onProgress,
      });
      return summaryOf(decoded.manifest, decoded.containerSha256);
    },

    async restoreBackup(container, passphrase) {
      validatePassphrase(passphrase);
      const decoded = await decodeArchive({
        container,
        passphrase,
        limits: ports.limits,
        onProgress: ports.onProgress,
      });
      const currentSchema = await schemaVersion(ports);
      const snapshot = validateDatabaseSnapshot(decoded.database, currentSchema);
      const preflight = await ports.store.integrityCheck();
      if (!preflight.valid) {
        throw new BackupError('STORE_FAILED', `本地数据库未通过完整性检查：${preflight.errors.join('；')}`);
      }

      ports.onProgress?.({ stage: 'validate', ratio: 1 });
      const before = await captureDatabase(ports);
      const oldMedia = new Map<string, Uint8Array | null>();
      for (const path of decoded.media.keys()) oldMedia.set(path, await ports.media.read(path));

      ports.onProgress?.({ stage: 'write', ratio: 0 });
      let written = 0;
      try {
        for (const [path, bytes] of decoded.media) {
          await ports.media.write(path, bytes);
          written += 1;
          ports.onProgress?.({ stage: 'write', ratio: written / Math.max(1, decoded.media.size) });
        }
      } catch (error) {
        await compensateMedia(ports, oldMedia);
        throw error instanceof BackupError ? error : new BackupError('STORE_FAILED', '恢复媒体文件失败');
      }

      ports.onProgress?.({ stage: 'restore', ratio: 0 });
      try {
        await applyDatabaseSnapshot(ports, snapshot);
        await recordOperation(ports, {
          type: 'restore',
          schemaVersion: currentSchema,
          summary: summaryOf(decoded.manifest, decoded.containerSha256),
          containerHash: decoded.containerSha256,
          startedAt: ports.now(),
        });
      } catch (error) {
        await compensateMedia(ports, oldMedia);
        await applyDatabaseSnapshot(ports, before).catch(() => undefined);
        throw error instanceof BackupError ? error : new BackupError('STORE_FAILED', '恢复数据库失败');
      }

      const after = await ports.store.integrityCheck();
      if (!after.valid) {
        await compensateMedia(ports, oldMedia);
        await applyDatabaseSnapshot(ports, before).catch(() => undefined);
        throw new BackupError('STORE_FAILED', `恢复后完整性检查失败：${after.errors.join('；')}`);
      }
      ports.onProgress?.({ stage: 'restore', ratio: 1 });
      return summaryOf(decoded.manifest, decoded.containerSha256);
    },
  };
}

async function compensateMedia(ports: BackupPorts, oldMedia: ReadonlyMap<string, Uint8Array | null>): Promise<void> {
  for (const [path, bytes] of oldMedia) {
    try {
      if (bytes) await ports.media.write(path, bytes);
      else await ports.media.remove(path);
    } catch {
      // The original error is more useful; a repair scan will report leftovers.
    }
  }
}
