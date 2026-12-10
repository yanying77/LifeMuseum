import { createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { SqlDriver, SqlValue } from '@lifemuseum/local-store';

/**
 * node:sqlite is the same SQLite engine family as expo-sqlite, so contract tests
 * exercise the real SQL and migration behaviour on a desktop runner. It does not
 * prove the Expo binding, encryption or device storage — those stay device gates.
 */
export function createNodeSqliteDriver(location: string): SqlDriver {
  const db = new DatabaseSync(location);
  let closed = false;

  const statement = (sql: string) => db.prepare(sql);

  return {
    dialect: 'sqlite',
    async exec(sql) {
      db.exec(sql);
    },
    async all<T>(sql: string, params: readonly SqlValue[] = []) {
      return statement(sql).all(...params) as T[];
    },
    async first<T>(sql: string, params: readonly SqlValue[] = []) {
      return (statement(sql).get(...params) as T | undefined) ?? null;
    },
    async run(sql: string, params: readonly SqlValue[] = []) {
      statement(sql).run(...params);
    },
    async close() {
      if (closed) return;
      closed = true;
      db.close();
    },
  };
}

export async function sha256Hex(value: string): Promise<string> {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function nodeRandomFill(bytes: Uint8Array): void {
  bytes.set(randomBytes(bytes.length));
}
