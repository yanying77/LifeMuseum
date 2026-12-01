import { sqliteV0Sql } from './generated/sqlite-v0';

export const sqliteV0Migration = {
  version: 1,
  name: 'schema_v0',
  checksumSha256: '3a7cebb4a842548f72890b6bb2e57589fdadc36f38210f64d50fcc5e9067bbad',
  sql: sqliteV0Sql,
} as const;

export interface MigrationDatabase {
  getFirstAsync<T>(sql: string): Promise<T | null>;
  execAsync(sql: string): Promise<void>;
}

export type MigrationResult = 'applied' | 'already-applied';

export interface SqlMigration {
  readonly version: 1;
  readonly name: string;
  readonly checksumSha256: string;
  readonly sql: string;
}

export async function applySqliteV0Migration(
  db: MigrationDatabase,
  hashSql: (sql: string) => Promise<string>,
  migration: SqlMigration = sqliteV0Migration,
): Promise<MigrationResult> {
  if (await hashSql(migration.sql.replace(/\r\n/g, '\n').trimEnd()) !== migration.checksumSha256) {
    throw new Error('Migration source checksum mismatch');
  }
  const current = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (current?.user_version === 1) {
    const row = await db.getFirstAsync<{ name: string; checksum_sha256: string }>(
      'SELECT name, checksum_sha256 FROM schema_migration WHERE version = 1',
    );
    if (row?.name !== migration.name || row.checksum_sha256 !== migration.checksumSha256) {
      throw new Error('Migration checksum mismatch; database requires read-only recovery');
    }
    return 'already-applied';
  }
  if (current?.user_version !== 0) {
    throw new Error('Unsupported database schema version; do not overwrite');
  }
  const marker = '__COMPUTED_BY_MIGRATION_RUNNER__';
  if (migration.sql.split(marker).length !== 2 || !/^[0-9a-f]{64}$/.test(migration.checksumSha256)) {
    throw new Error('Invalid migration manifest');
  }
  try {
    await db.execAsync(migration.sql.replace(marker, migration.checksumSha256));
  } catch (error) {
    try { await db.execAsync('ROLLBACK'); } catch { /* The engine may have rolled back already. */ }
    throw error;
  }
  const applied = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (applied?.user_version !== 1) throw new Error('Migration did not set expected schema version');
  return 'applied';
}
