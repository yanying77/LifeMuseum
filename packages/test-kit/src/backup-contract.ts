import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import {
  type CinemaPorts,
  bootstrapLocalMuseum,
  buildCinemaSnapshot,
  createApplicationBackupService,
  createUserCinemaWork,
  importViewingMedia,
  listCinemaTimeline,
  recordViewing,
  setWorkRelation,
  trashViewing,
} from '@lifemuseum/application';
import { BACKUP_TABLES, BackupError, encodeArchive, type BackupMediaPort, type BackupService } from '@lifemuseum/backup';
import type { MediaFilePort } from '@lifemuseum/contracts';
import { createUuidV7 } from '@lifemuseum/local-store';
import { createCinemaPorts } from './cinema-contract';
import { createTravelPorts } from './geo-contract';
import { createLifeLightPorts } from './lifelight-contract';
import {
  persistGeoFixtures,
  recordTravel,
  importTravelMedia,
  listTravelTimeline,
  setTravelTrashed,
  seedLifeLightCatalog,
  recordActivity,
  importActivityMedia,
  listLifeLightBoard,
} from '@lifemuseum/application';
import { GEO_FIXTURE } from '@lifemuseum/geo-fixture';
import type { StoreHandle } from './contract';
import { nodeRandomFill } from './node-sqlite-driver';

const PASSPHRASE = 'A readable but not realistic test passphrase';
const KDF = { t: 1, m: 8, p: 1 };

export interface BackupContractOptions {
  readonly name: string;
  create(): Promise<StoreHandle>;
}

interface HarnessMediaSource {
  readonly bytes: Uint8Array;
  readonly mimeType: string;
  readonly kind: 'image';
}

interface MediaHarness {
  readonly files: MediaFilePort<HarnessMediaSource>;
  readonly committed: Map<string, Uint8Array>;
  readonly backup: BackupMediaPort;
}

function createMediaHarness(): MediaHarness {
  const staged = new Map<string, HarnessMediaSource>();
  const committed = new Map<string, Uint8Array>();
  let counter = 0;
  const files = {
    async stage(source: HarnessMediaSource) {
      const token = `stage-${counter++}`;
      staged.set(token, source);
      return {
        token,
        kind: source.kind,
        mimeType: source.mimeType,
        byteSize: source.bytes.length,
        sha256: createHash('sha256').update(source.bytes).digest('hex'),
      };
    },
    async commit(media: { token: string }, relativePath: string) {
      const item = staged.get(media.token);
      if (!item) throw new Error('Staged media missing');
      committed.set(relativePath, item.bytes);
      staged.delete(media.token);
    },
    async discard(media: { token: string }) { staged.delete(media.token); },
    async removeCommitted(relativePath: string) { committed.delete(relativePath); },
  } as const;
  return {
    files,
    committed,
    backup: {
      async read(path) { return committed.get(path) ?? null; },
      async write(path, bytes) { committed.set(path, Uint8Array.from(bytes)); },
      async remove(path) { committed.delete(path); },
    },
  };
}

function createBackupServiceFor(handle: StoreHandle, media: MediaHarness): BackupService {
  return createApplicationBackupService({
    store: {
      all: (sql, params) => handle.store.all(sql, params),
      run: (sql, params) => handle.store.run(sql, params),
      transaction: (run) => handle.store.transaction(() => run()),
      integrityCheck: () => handle.store.integrityCheck(),
    },
    media: media.backup,
    randomBytes: (count) => {
      const bytes = new Uint8Array(count);
      nodeRandomFill(bytes);
      return bytes;
    },
    newId: () => createUuidV7(Date.now(), nodeRandomFill),
    now: () => Date.now(),
    kdf: KDF,
  });
}

async function seedCinema(handle: StoreHandle, media: MediaHarness) {
  const cinema: CinemaPorts = createCinemaPorts(handle);
  const { profile, museum } = await bootstrapLocalMuseum({
    store: handle.store,
    profiles: handle.repositories.profiles,
    museums: handle.repositories.museums,
    halls: handle.repositories.halls,
    newId: cinema.newId,
    timezoneId: 'Asia/Shanghai',
    locale: 'zh-CN',
  });
  const work = await createUserCinemaWork(cinema, {
    title: '海边 🎬 的超长标题用于验证 Unicode 与字节级往返不会被截断',
    workType: 'movie',
    ownerProfileId: profile.id,
  });
  const relation = await setWorkRelation(cinema, {
    museumId: museum.id,
    catalogWorkId: work.id,
    state: 'watched',
  });
  const first = await recordViewing(cinema, {
    relationId: relation.id,
    museumId: museum.id,
    workTitle: work.title,
    watchedAt: 1_800_000_000_000,
    timezoneId: 'Asia/Shanghai',
    venue: '放映厅 A',
    reviewText: '影评：海边、🎬、café —— 这一条包含足够长的正文来验证字节级往返。',
    spoilerLevel: 'contains_spoilers',
  });
  await importViewingMedia(cinema, {
    museumId: museum.id,
    eventId: first.event.id,
    source: { bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), mimeType: 'image/png', kind: 'image' },
    files: media.files,
    role: 'attachment',
  });
  const second = await recordViewing(cinema, {
    relationId: relation.id,
    museumId: museum.id,
    workTitle: work.title,
    watchedAt: 1_800_003_600_000,
    timezoneId: 'Asia/Shanghai',
    reviewText: '稍后会被移入垃圾箱的第二条记录',
  });
  await trashViewing(cinema, second.event.id);
  return { cinema, profile, museum, work, relation, first, second };
}

async function databaseDigest(handle: StoreHandle): Promise<string> {
  const parts: string[] = [];
  for (const definition of BACKUP_TABLES) {
    if (definition.name === 'backup_operation' || definition.name === 'schema_migration') continue;
    const rows = await handle.store.all<Record<string, unknown>>(`SELECT ${definition.columns.join(', ')} FROM ${definition.name}`);
    parts.push(`${definition.name}:${JSON.stringify(rows)}`);
  }
  return createHash('sha256').update(parts.join('\n')).digest('hex');
}

function mediaDigest(media: MediaHarness): string {
  const entries = [...media.committed.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([path, bytes]) => `${path}:${Buffer.from(bytes).toString('hex')}`);
  return createHash('sha256').update(entries.join('\n')).digest('hex');
}

async function assertUnchanged(handle: StoreHandle, media: MediaHarness, before: { db: string; files: string }) {
  assert.equal(await databaseDigest(handle), before.db);
  assert.equal(mediaDigest(media), before.files);
}

function makeArchiveInput(relativePath: string, mediaBytes: number) {
  const bytes = new Uint8Array([1, 2, 3]);
  return {
    manifest: {
      format: 'lifemuseum-backup' as const,
      containerVersion: 1 as const,
      schemaVersion: 1,
      createdAt: Date.now(),
      appVersion: '0.0.1',
      museum: { id: 'museum-1', name: '恶意备份', profileId: 'profile-1' },
      counts: { tables: {}, records: 1, media: 1, mediaBytes },
      media: [{
        assetId: 'asset-1',
        relativePath,
        mimeType: 'image/png',
        byteSize: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      }],
      payloadDigest: 'pending',
    },
    database: { schemaVersion: 1, tables: {} },
    media: new Map([['media/asset-1', bytes]]),
    passphrase: PASSPHRASE,
    randomBytes: (count: number) => {
      const bytes = new Uint8Array(count);
      nodeRandomFill(bytes);
      return bytes;
    },
    kdf: KDF,
  };
}

export function runBackupContract(options: BackupContractOptions): void {
  const scope = options.name;

  test(`${scope}: travel records, visits and deduplicated media survive backup and reopen`, async () => {
    const source = await options.create();
    const target = await options.create();
    const sourceMedia = createMediaHarness();
    const targetMedia = createMediaHarness();
    let reopened: StoreHandle | null = null;
    try {
      const seeded = await seedCinema(source, sourceMedia);
      const ports = createTravelPorts(source);
      await persistGeoFixtures(ports, GEO_FIXTURE);
      const input = { museumId: seeded.museum.id, title: '杭州旅行', startedOn: '2026-10-01', endedOn: '2026-10-03',
        timezoneId: 'Asia/Shanghai', note: '照片与旅途', visits: [{ geoUnitId: 'geo:cn-zj-hz', visitedOn: '2026-10-02', note: '散步' }] };
      const first = await recordTravel(ports, input);
      const second = await recordTravel(ports, { ...input, title: '旅行垃圾箱' });
      const mediaInput = { museumId: seeded.museum.id, eventId: first.id,
        source: { bytes: new Uint8Array([1, 2, 3, 4]), mimeType: 'image/png', kind: 'image' as const }, files: sourceMedia.files };
      await importTravelMedia(ports, mediaInput);
      const duplicate = await importTravelMedia(ports, mediaInput);
      assert.equal(duplicate.reused, true);
      assert.equal((await listTravelTimeline(ports, seeded.museum.id)).find((entry) => entry.event.id === first.id)?.media.length, 1);
      await setTravelTrashed(ports, { museumId: seeded.museum.id, eventId: second.id, trashed: true });
      const lifelight = createLifeLightPorts(source, () => 1_800_005_000_000);
      await seedLifeLightCatalog(lifelight);
      const activityRun = await recordActivity(lifelight, {
        museumId: seeded.museum.id,
        activityId: 'act:sports:running',
        occurredAt: 1_800_004_000_000,
        timezoneId: 'Asia/Shanghai',
        note: '备份测试跑步记录',
        metrics: { kind: 'practice', durationMinutes: 30 },
      });
      await importActivityMedia(lifelight, {
        museumId: seeded.museum.id,
        recordId: activityRun.record.id,
        source: { bytes: new Uint8Array([5, 6, 7, 8]), mimeType: 'image/png', kind: 'image' },
        files: sourceMedia.files,
      });
      const archive = await createBackupServiceFor(source, sourceMedia).exportBackup(PASSPHRASE);
      await createBackupServiceFor(target, targetMedia).restoreBackup(archive.bytes, PASSPHRASE);
      const restored = createTravelPorts(target);
      const restoredLifeLight = createLifeLightPorts(target, () => 1_800_005_000_000);
      assert.deepEqual(await listTravelTimeline(restored, seeded.museum.id), await listTravelTimeline(ports, seeded.museum.id));
      assert.deepEqual(await listTravelTimeline(restored, seeded.museum.id, true), await listTravelTimeline(ports, seeded.museum.id, true));
      assert.deepEqual(
        await listLifeLightBoard(restoredLifeLight, seeded.museum.id, { hallCode: 'sports', now: 1_800_005_000_000 }),
        await listLifeLightBoard(lifelight, seeded.museum.id, { hallCode: 'sports', now: 1_800_005_000_000 }),
      );
      assert.deepEqual(sourceMedia.committed, targetMedia.committed);
      await target.store.close(); reopened = await target.reopen();
      assert.equal((await listTravelTimeline(createTravelPorts(reopened), seeded.museum.id))[0]?.event.id, first.id);
    } finally { await source.dispose(); if (reopened) await reopened.dispose(); else await target.dispose(); }
  });

  test(`${scope}: legacy schema-1 backup restores without replacing target migration metadata`, async () => {
    const handle = await options.create();
    const media = createMediaHarness();
    let reopened: StoreHandle | null = null;
    try {
      const { museum } = await seedCinema(handle, media);
      const definitions = BACKUP_TABLES.filter((table) => !['travel_event', 'place_visit'].includes(table.name));
      const tables: Record<string, { columns: string[]; rows: (string | number | null)[][] }> = {};
      const counts: Record<string, number> = {};
      for (const definition of definitions) {
        const rows = await handle.store.all<Record<string, string | number | null>>(`SELECT ${definition.columns.join(', ')} FROM ${definition.name}${definition.name === 'schema_migration' ? ' WHERE version = 1' : ''}`);
        tables[definition.name] = { columns: [...definition.columns], rows: rows.map((row) => definition.columns.map((column) => row[column] ?? null)) };
        counts[definition.name] = rows.length;
      }
      // Reuse the original export's verified media manifest and byte frames.
      const { decodeArchive } = await import('@lifemuseum/backup');
      const original = await createBackupServiceFor(handle, media).exportBackup(PASSPHRASE);
      const decoded = await decodeArchive({ container: original.bytes, passphrase: PASSPHRASE });
      const records = definitions.filter((table) => !['schema_migration', 'backup_operation'].includes(table.name)).reduce((n, table) => n + (counts[table.name] ?? 0), 0);
      const legacy = await encodeArchive({ manifest: { ...decoded.manifest, schemaVersion: 1,
        counts: { ...decoded.manifest.counts, tables: counts, records } }, database: { schemaVersion: 1, tables },
        media: new Map(decoded.manifest.media.map((entry) => [`media/${entry.assetId}`, decoded.media.get(entry.relativePath)!])),
        passphrase: PASSPHRASE, randomBytes: (count: number) => { const bytes = new Uint8Array(count); nodeRandomFill(bytes); return bytes; }, kdf: KDF });
      await createBackupServiceFor(handle, media).restoreBackup(legacy.bytes, PASSPHRASE);
      assert.equal(Number((await handle.store.first<{ n: number }>('SELECT MAX(version) AS n FROM schema_migration'))?.n), 2);
      await handle.store.close(); reopened = await handle.reopen();
      assert.equal((await reopened.repositories.museums.findById(museum.id))?.name, museum.name);
      assert.equal((await listTravelTimeline(createTravelPorts(reopened), museum.id)).length, 0);
    } finally { if (reopened) await reopened.dispose(); else await handle.dispose(); }
  });

  test(`${scope}: cinema records and media survive encrypted export and clean restore`, async () => {
    const sourceMedia = createMediaHarness();
    const targetMedia = createMediaHarness();
    const source = await options.create();
    const target = await options.create();
    try {
      const seeded = await seedCinema(source, sourceMedia);
      const sourceSnapshot = await buildCinemaSnapshot(seeded.cinema, seeded.museum.id);
      const sourceTimeline = await listCinemaTimeline(seeded.cinema, seeded.museum.id);
      const exportResult = await createBackupServiceFor(source, sourceMedia).exportBackup(PASSPHRASE);
      assert.equal(exportResult.summary.media, 1);
      assert.equal(exportResult.summary.records > 0, true);

      const restored = await createBackupServiceFor(target, targetMedia).restoreBackup(exportResult.bytes, PASSPHRASE);
      assert.equal(restored.museumName, seeded.museum.name);
      assert.equal(restored.schemaVersion, 2);

      const targetCinema = createCinemaPorts(target);
      assert.deepEqual(await buildCinemaSnapshot(targetCinema, seeded.museum.id), sourceSnapshot);
      assert.deepEqual(await listCinemaTimeline(targetCinema, seeded.museum.id), sourceTimeline);
      assert.equal(await databaseDigest(target), await databaseDigest(source));
      assert.deepEqual(targetMedia.committed, sourceMedia.committed);

      const operations = await target.store.all<{ status: string }>(
        "SELECT status FROM backup_operation WHERE operation_type = 'restore'",
      );
      assert.equal(operations.some((row) => row.status === 'succeeded'), true);
    } finally {
      await source.dispose();
      await target.dispose();
    }
  });

  test(`${scope}: wrong passphrase, truncation and ciphertext damage never touch the target`, async () => {
    const sourceMedia = createMediaHarness();
    const targetMedia = createMediaHarness();
    const source = await options.create();
    const target = await options.create();
    try {
      await seedCinema(source, sourceMedia);
      const { bytes } = await createBackupServiceFor(source, sourceMedia).exportBackup(PASSPHRASE);
      const flipped = Uint8Array.from(bytes);
      flipped[flipped.length - 40] = (flipped[flipped.length - 40] ?? 0) ^ 1;
      const service = createBackupServiceFor(target, targetMedia);
      const before = { db: await databaseDigest(target), files: mediaDigest(targetMedia) };

      await assert.rejects(
        service.restoreBackup(bytes, 'an entirely wrong passphrase'),
        (error: unknown) => error instanceof Error && error.message === '备份无法解密或已损坏',
      );
      await assertUnchanged(target, targetMedia, before);
      await assert.rejects(
        service.restoreBackup(bytes.slice(0, 12), PASSPHRASE),
        /Not a LifeMuseum backup|header is truncated/,
      );
      await assertUnchanged(target, targetMedia, before);
      await assert.rejects(
        service.restoreBackup(flipped, PASSPHRASE),
        (error: unknown) => error instanceof Error && error.message === '备份无法解密或已损坏',
      );
      await assertUnchanged(target, targetMedia, before);
    } finally {
      await source.dispose();
      await target.dispose();
    }
  });

  test(`${scope}: path traversal and oversized manifest are rejected before any write`, async () => {
    const source = await options.create();
    const target = await options.create();
    const targetMedia = createMediaHarness();
    try {
      await seedCinema(source, createMediaHarness());
      const service = createBackupServiceFor(target, targetMedia);
      const before = { db: await databaseDigest(target), files: mediaDigest(targetMedia) };
      const traversal = await encodeArchive(makeArchiveInput('../escape.jpg', 3));
      const oversized = await encodeArchive(makeArchiveInput('media/museum-1/asset-1.jpg', 10 ** 12));

      await assert.rejects(service.restoreBackup(traversal.bytes, PASSPHRASE), /Unsafe media relative path/);
      await assert.rejects(service.restoreBackup(oversized.bytes, PASSPHRASE), /byte count mismatch|expands beyond/);
      await assertUnchanged(target, targetMedia, before);
    } finally {
      await source.dispose();
      await target.dispose();
    }
  });

  test(`${scope}: two exports with the same passphrase use fresh salt and nonce`, async () => {
    const media = createMediaHarness();
    const handle = await options.create();
    try {
      await seedCinema(handle, media);
      const service = createBackupServiceFor(handle, media);
      const first = await service.exportBackup(PASSPHRASE);
      const second = await service.exportBackup(PASSPHRASE);
      assert.notDeepEqual(first.bytes, second.bytes);
      assert.notEqual(first.summary.containerSha256, second.summary.containerSha256);
      assert.equal((await service.inspectBackup(first.bytes, PASSPHRASE)).records, first.summary.records);
      assert.equal((await service.inspectBackup(second.bytes, PASSPHRASE)).records, second.summary.records);
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: short passphrases are rejected before container work`, async () => {
    const media = createMediaHarness();
    const handle = await options.create();
    try {
      await seedCinema(handle, media);
      const service = createBackupServiceFor(handle, media);
      await assert.rejects(
        service.exportBackup('short'),
        (error: unknown) => error instanceof BackupError && error.code === 'VALIDATION_FAILED',
      );
    } finally {
      await handle.dispose();
    }
  });
}
