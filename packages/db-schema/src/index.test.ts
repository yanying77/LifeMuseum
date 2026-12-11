import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { applySqliteV0Migration, postgresV0Migration, sqliteV0Migration, sqliteTravelMigration, postgresTravelMigration } from './index';

for (const [migration, file] of [[sqliteTravelMigration, 'sqlite/0002_travel.sql'], [postgresTravelMigration, 'postgres/0002_travel.pg.sql']] as const) {
  test(`travel migration ${file} matches reviewed SQL and checksum`, async () => {
    const sql = readFileSync(join(import.meta.dirname, '../migrations', file), 'utf8').replace(/\r\n/g, '\n').trimEnd();
    assert.equal(sql, migration.sql);
    assert.equal(await hashSql(sql), migration.checksumSha256);
  });
}

const hashSql = async (sql: string) => createHash('sha256').update(sql).digest('hex');

function adapter(db: DatabaseSync) {
  return {
    getFirstAsync: async <T>(sql: string): Promise<T | null> => (db.prepare(sql).get() as T | undefined) ?? null,
    execAsync: async (sql: string) => { db.exec(sql); },
  };
}

test('generated SQL exactly matches the immutable reviewed migration and checksum', async () => {
  const file = readFileSync(join(import.meta.dirname, '../migrations/sqlite/0001_schema_v0.sql'), 'utf8')
    .replace(/\r\n/g, '\n').trimEnd();
  assert.equal(sqliteV0Migration.sql, file);
  assert.equal(await hashSql(file), sqliteV0Migration.checksumSha256);
});

test('generated Postgres SQL matches its reviewed migration and checksum', async () => {
  const file = readFileSync(join(import.meta.dirname, '../migrations/postgres/0001_schema_v0.pg.sql'), 'utf8')
    .replace(/\r\n/g, '\n').trimEnd();
  assert.equal(postgresV0Migration.sql, file);
  assert.equal(await hashSql(file), postgresV0Migration.checksumSha256);
});

test('the two dialects declare the same tables and columns', () => {
  const tablesOf = (sql: string) =>
    [...sql.matchAll(/CREATE TABLE (\w+)/g)].map((match) => match[1]!).sort();
  assert.deepEqual(tablesOf(postgresV0Migration.sql), tablesOf(sqliteV0Migration.sql));

  const columnsOf = (sql: string, table: string) => {
    const start = sql.indexOf(`CREATE TABLE ${table} (`);
    assert.ok(start >= 0, `${table} missing`);
    const body = sql.slice(start, sql.indexOf('\n);', start));
    return [...body.matchAll(/^\s{2}(\w+) /gm)].map((match) => match[1]!).sort();
  };
  for (const table of tablesOf(sqliteV0Migration.sql)) {
    assert.deepEqual(columnsOf(postgresV0Migration.sql, table), columnsOf(sqliteV0Migration.sql, table), table);
  }
});

test('Schema V0 applies atomically to an empty SQLite database and is idempotent', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    assert.equal(await applySqliteV0Migration(adapter(db), hashSql), 'applied');
    assert.equal(await applySqliteV0Migration(adapter(db), hashSql), 'already-applied');
    const version = db.prepare('PRAGMA user_version').get() as { user_version: number };
    assert.equal(version.user_version, 1);
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
    for (const name of ['museum', 'memory', 'media_asset', 'media_binding', 'hall', 'activity', 'user_geo_relation']) {
      assert.ok(tables.some((table) => table.name === name), `${name} missing`);
    }
    const fkErrors = db.prepare('PRAGMA foreign_key_check').all();
    assert.equal(fkErrors.length, 0);
  } finally {
    db.close();
  }
});

test('changed migration source is rejected before touching the database', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const changed = { ...sqliteV0Migration, sql: `${sqliteV0Migration.sql}\n-- tampered` };
    await assert.rejects(() => applySqliteV0Migration(adapter(db), hashSql, changed), /source checksum mismatch/);
    assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 0);
  } finally {
    db.close();
  }
});

test('unknown database version is not overwritten', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('PRAGMA user_version = 99');
    await assert.rejects(() => applySqliteV0Migration(adapter(db), hashSql), /Unsupported database schema version/);
    assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 99);
  } finally {
    db.close();
  }
});

test('failed migration rolls back all tables and preserves version zero', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const sql = sqliteV0Migration.sql.replace('CREATE TABLE memory (', 'CREATE TABLE memory BROKEN (');
    const broken = { ...sqliteV0Migration, sql, checksumSha256: await hashSql(sql) };
    await assert.rejects(() => applySqliteV0Migration(adapter(db), hashSql, broken));
    assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 0);
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='museum'").all();
    assert.equal(tables.length, 0);
  } finally {
    db.close();
  }
});
