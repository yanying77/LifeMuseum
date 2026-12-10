/**
 * The only database surface the store needs. Implementations live with the
 * platform that owns them: expo-sqlite (Mobile), PGlite (Web), node:sqlite (tests).
 */
export type SqlDialect = 'sqlite' | 'postgres';

export type SqlValue = string | number | null;

export interface SqlDriver {
  readonly dialect: SqlDialect;
  /** Runs one or more statements with no parameters. Used for DDL and transactions. */
  exec(sql: string): Promise<void>;
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  run(sql: string, params?: readonly SqlValue[]): Promise<void>;
  close(): Promise<void>;
}

/**
 * Postgres numbers parameters as $1..$n, SQLite as ?. Repositories are written
 * once with `?`; the store rewrites them for the Postgres driver. Question marks
 * inside single-quoted literals are left untouched.
 */
export function toPostgresPlaceholders(sql: string): string {
  let result = '';
  let inLiteral = false;
  let index = 1;
  for (let position = 0; position < sql.length; position += 1) {
    const character = sql[position]!;
    if (character === "'") {
      inLiteral = !inLiteral;
      result += character;
      continue;
    }
    if (character === '?' && !inLiteral) {
      result += `$${index}`;
      index += 1;
      continue;
    }
    result += character;
  }
  return result;
}
