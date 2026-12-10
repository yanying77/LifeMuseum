import { PGlite } from '@electric-sql/pglite';
import type { SqlDialect, SqlDriver, SqlValue } from '@lifemuseum/local-store';

/**
 * PGlite is a real PostgreSQL compiled to WASM. It keeps the Web client on the
 * same dialect as the future server, at the cost of a second migration file.
 *
 * BIGINT comes back as bigint; the rest of the app works with numbers, so rows
 * are normalised at the driver boundary instead of leaking bigint everywhere.
 */
export async function createPgliteDriver(location: string): Promise<SqlDriver> {
  const db = await PGlite.create(location);
  const dialect: SqlDialect = 'postgres';
  let closed = false;

  const normalise = <T>(rows: T[]): T[] =>
    rows.map((row) => {
      if (!row || typeof row !== 'object') return row;
      const output: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(row as Record<string, unknown>)) {
        output[key] = typeof value === 'bigint' ? Number(value) : value;
      }
      return output as T;
    });

  return {
    dialect,
    async exec(sql) {
      await db.exec(sql);
    },
    async all<T>(sql: string, params: readonly SqlValue[] = []) {
      const result = await db.query<T>(sql, [...params]);
      return normalise(result.rows);
    },
    async first<T>(sql: string, params: readonly SqlValue[] = []) {
      const result = await db.query<T>(sql, [...params]);
      return normalise(result.rows)[0] ?? null;
    },
    async run(sql: string, params: readonly SqlValue[] = []) {
      await db.query(sql, [...params]);
    },
    async close() {
      if (closed) return;
      closed = true;
      await db.close();
    },
  };
}
