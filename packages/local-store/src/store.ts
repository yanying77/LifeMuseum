import type { IntegrityReport, LocalStore, TransactionContext } from '@lifemuseum/contracts';
import { type SqlDriver, type SqlValue, toPostgresPlaceholders } from './driver';
import { REQUIRED_TABLES, type SqlMigration, embedChecksum, migrationsFor, normaliseSql } from './migrations';

export interface Queryable {
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  run(sql: string, params?: readonly SqlValue[]): Promise<void>;
}

export interface SqlLocalStoreOptions {
  readonly driver: SqlDriver;
  /** Injected so no package ships a crypto implementation of its own. */
  readonly hashSql: (sql: string) => Promise<string>;
  readonly newId: () => string;
  readonly deviceId: string;
  readonly now?: () => number;
  readonly migrations?: readonly SqlMigration[];
}

/**
 * One implementation of LocalStore for both dialects. Repositories are written
 * with `?` placeholders; the Postgres driver receives `$n`.
 *
 * Every statement runs on the single connection owned by the driver, so a
 * transaction is simply BEGIN/COMMIT around the callback. Concurrent callers are
 * serialised; a nested call joins the open transaction instead of opening a
 * second one.
 */
export class SqlLocalStore implements LocalStore, Queryable {
  readonly driver: SqlDriver;
  readonly deviceId: string;
  readonly newId: () => string;

  private readonly hashSql: (sql: string) => Promise<string>;
  private readonly migrations: readonly SqlMigration[];
  private readonly clock: () => number;
  private queue: Promise<unknown> = Promise.resolve();
  private depth = 0;
  private activeTx: TransactionContext | null = null;

  constructor(options: SqlLocalStoreOptions) {
    this.driver = options.driver;
    this.hashSql = options.hashSql;
    this.newId = options.newId;
    this.deviceId = options.deviceId;
    this.clock = options.now ?? (() => Date.now());
    this.migrations = options.migrations ?? migrationsFor(options.driver.dialect);
  }

  get dialect() {
    return this.driver.dialect;
  }

  now(): number {
    return this.clock();
  }

  /** Opens the connection contract the rest of the app relies on. Idempotent. */
  async initialize(): Promise<void> {
    await this.enableForeignKeys();
    await this.migrate();
  }

  /**
   * SQLite only enforces foreign keys per connection, and the setting is lost
   * whenever the database is reopened. Verify instead of assuming.
   */
  async enableForeignKeys(): Promise<void> {
    if (this.driver.dialect !== 'sqlite') return;
    await this.driver.exec('PRAGMA foreign_keys = ON');
    const row = await this.driver.first<{ foreign_keys: number }>('PRAGMA foreign_keys');
    if (row?.foreign_keys !== 1) throw new Error('SQLite foreign key enforcement could not be enabled');
  }

  async migrate(): Promise<void> {
    const latest = this.migrations.at(-1)?.version ?? 0;
    if (await this.schemaVersion() > latest) throw new Error('Database schema version is newer than this build supports');
    for (const migration of this.migrations) {
      await this.applyMigration(migration);
    }
  }

  async transaction<T>(run: (tx: TransactionContext) => Promise<T>): Promise<T> {
    if (this.depth > 0 && this.activeTx) return run(this.activeTx);

    const next = this.queue.then(async () => {
      await this.driver.exec(this.driver.dialect === 'sqlite' ? 'BEGIN IMMEDIATE' : 'BEGIN');
      this.depth = 1;
      const context: TransactionContext = { id: this.newId() };
      this.activeTx = context;
      try {
        const value = await run(context);
        await this.driver.exec('COMMIT');
        return value;
      } catch (error) {
        try {
          await this.driver.exec('ROLLBACK');
        } catch {
          // The engine may already have rolled the transaction back.
        }
        throw error;
      } finally {
        this.depth = 0;
        this.activeTx = null;
      }
    });
    this.queue = next.catch(() => undefined);
    return next;
  }

  async integrityCheck(): Promise<IntegrityReport> {
    const errors: string[] = [];
    const tables = await this.tableNames();
    for (const table of REQUIRED_TABLES) {
      if (!tables.includes(table)) errors.push(`Missing table: ${table}`);
    }
    if (this.driver.dialect === 'sqlite') {
      const rows = await this.driver.all<{ integrity_check: string }>('PRAGMA integrity_check');
      for (const row of rows) {
        if (row.integrity_check !== 'ok') errors.push(`SQLite integrity: ${row.integrity_check}`);
      }
      const violations = await this.driver.all('PRAGMA foreign_key_check');
      if (violations.length > 0) errors.push(`Foreign key violations: ${violations.length}`);
    }
    return { valid: errors.length === 0, errors };
  }

  async close(): Promise<void> {
    await this.driver.close();
  }

  async all<T>(sql: string, params: readonly SqlValue[] = []): Promise<T[]> {
    return this.driver.all<T>(this.prepare(sql), params);
  }

  async first<T>(sql: string, params: readonly SqlValue[] = []): Promise<T | null> {
    return this.driver.first<T>(this.prepare(sql), params);
  }

  async run(sql: string, params: readonly SqlValue[] = []): Promise<void> {
    await this.driver.run(this.prepare(sql), params);
  }

  private prepare(sql: string): string {
    return this.driver.dialect === 'postgres' ? toPostgresPlaceholders(sql) : sql;
  }

  private async tableNames(): Promise<string[]> {
    if (this.driver.dialect === 'sqlite') {
      const rows = await this.driver.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
      return rows.map((row) => row.name);
    }
    const rows = await this.driver.all<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'",
    );
    return rows.map((row) => row.table_name);
  }

  private async schemaVersion(): Promise<number> {
    if (this.driver.dialect === 'sqlite') {
      const row = await this.driver.first<{ user_version: number }>('PRAGMA user_version');
      return row?.user_version ?? 0;
    }
    const table = await this.driver.first<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'schema_migration'",
    );
    if (!table) return 0;
    const row = await this.driver.first<{ version: number | string | null }>(
      'SELECT MAX(version) AS version FROM schema_migration',
    );
    if (row?.version === null || row?.version === undefined) return 0;
    return Number(row.version);
  }

  private async applyMigration(migration: SqlMigration): Promise<void> {
    const sql = normaliseSql(migration.sql);
    const checksum = await this.hashSql(sql);
    if (checksum !== migration.checksumSha256) {
      throw new Error('Migration source checksum mismatch');
    }

    const current = await this.schemaVersion();
    if (current >= migration.version) {
      const row = await this.driver.first<{ name: string; checksum_sha256: string }>(
        this.prepare('SELECT name, checksum_sha256 FROM schema_migration WHERE version = ?'),
        [migration.version],
      );
      if (row?.name !== migration.name || row.checksum_sha256 !== migration.checksumSha256) {
        throw new Error('Migration checksum mismatch; database requires read-only recovery');
      }
      return;
    }
    if (current > migration.version) {
      throw new Error(`Database schema version ${current} is newer than this build supports`);
    }
    if (current !== migration.version - 1) {
      throw new Error(`Missing migration before version ${migration.version}; database version is ${current}`);
    }

    const script = embedChecksum(sql, checksum);
    if (this.driver.dialect === 'sqlite') {
      try {
        await this.driver.exec(script);
      } catch (error) {
        try {
          await this.driver.exec('ROLLBACK');
        } catch {
          // Already rolled back by the engine.
        }
        throw error;
      }
    } else {
      await this.driver.exec('BEGIN');
      try {
        await this.driver.exec(script);
        await this.driver.exec('COMMIT');
      } catch (error) {
        try {
          await this.driver.exec('ROLLBACK');
        } catch {
          // Already rolled back by the engine.
        }
        throw error;
      }
    }

    const applied = await this.schemaVersion();
    if (applied !== migration.version) {
      throw new Error(`Migration did not reach version ${migration.version}; database reports ${applied}`);
    }
  }
}
