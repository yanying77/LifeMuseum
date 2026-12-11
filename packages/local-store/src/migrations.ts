import { postgresV0Migration, sqliteV0Migration, postgresTravelMigration, sqliteTravelMigration } from '@lifemuseum/db-schema';
import type { SqlDialect } from './driver';

export interface SqlMigration {
  readonly version: number;
  readonly name: string;
  readonly checksumSha256: string;
  readonly sql: string;
}

export const sqliteMigrations: readonly SqlMigration[] = [sqliteV0Migration, sqliteTravelMigration];
export const postgresMigrations: readonly SqlMigration[] = [postgresV0Migration, postgresTravelMigration];

export function migrationsFor(dialect: SqlDialect): readonly SqlMigration[] {
  return dialect === 'sqlite' ? sqliteMigrations : postgresMigrations;
}

export const MIGRATION_MARKER = '__COMPUTED_BY_MIGRATION_RUNNER__';

export const REQUIRED_TABLES = [
  'schema_migration', 'local_profile', 'museum', 'media_asset', 'hall', 'museum_hall',
  'memory', 'memory_block', 'media_binding', 'activity', 'user_activity_relation',
  'activity_record', 'geo_unit', 'user_geo_relation', 'catalog_work',
  'user_work_relation', 'viewing_event', 'backup_operation', 'travel_event', 'place_visit',
] as const;

/** Normalised so a CRLF checkout and an LF checkout share one checksum. */
export function normaliseSql(sql: string): string {
  return sql.replace(/\r\n/g, '\n').trimEnd();
}

export function embedChecksum(sql: string, checksum: string): string {
  const parts = sql.split(MIGRATION_MARKER);
  if (parts.length !== 2) throw new Error('Migration must contain exactly one checksum marker');
  return `${parts[0]}${checksum}${parts[1]}`;
}
