import * as SQLite from 'expo-sqlite';
import type { SqlDriver, SqlValue } from '@lifemuseum/local-store';

export interface ExpoSqliteDriverOptions {
  readonly databaseName: string;
  /** 64 hex characters. Comes from SecureStore at runtime; never logged or stored elsewhere. */
  readonly encryptionKey?: string;
}

/**
 * Thin binding from expo-sqlite to the SqlDriver port. Everything above this file
 * is platform-neutral, so the SQL and migration logic is covered by the shared
 * contract suite on a desktop SQLite before it ever runs on a phone.
 */
export async function createExpoSqliteDriver(options: ExpoSqliteDriverOptions): Promise<SqlDriver> {
  const db = await SQLite.openDatabaseAsync(options.databaseName);
  try {
    if (options.encryptionKey) {
      if (!/^[0-9a-f]{64}$/i.test(options.encryptionKey)) throw new Error('Invalid database encryption key');
      const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
      if (!cipher?.cipher_version) throw new Error('SQLCipher is unavailable in this build');
      await db.execAsync(`PRAGMA key = "x'${options.encryptionKey}'"`);
      // Forces SQLCipher to read the header now, so a wrong key fails here rather than mid-write.
      await db.getFirstAsync('SELECT count(*) AS count FROM sqlite_master');
    }
    await db.execAsync('PRAGMA journal_mode = WAL');
  } catch (error) {
    await db.closeAsync();
    throw error;
  }

  return {
    dialect: 'sqlite',
    async exec(sql) {
      await db.execAsync(sql);
    },
    async all<T>(sql: string, params: readonly SqlValue[] = []) {
      return db.getAllAsync<T>(sql, params as SQLite.SQLiteBindValue[]);
    },
    async first<T>(sql: string, params: readonly SqlValue[] = []) {
      return (await db.getFirstAsync<T>(sql, params as SQLite.SQLiteBindValue[])) ?? null;
    },
    async run(sql: string, params: readonly SqlValue[] = []) {
      await db.runAsync(sql, params as SQLite.SQLiteBindValue[]);
    },
    async close() {
      await db.closeAsync();
    },
  };
}
