import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { runSqlCipherProbe, type ProbeDatabase } from './sqlcipher-probe';

test('refuses to key or write a database when SQLCipher is missing', async () => {
  const statements: string[] = [];
  let closed = false;
  const database: ProbeDatabase = {
    getFirstAsync: async () => null,
    execAsync: async (sql) => { statements.push(sql); },
    closeAsync: async () => { closed = true; },
  };
  await assert.rejects(() => runSqlCipherProbe({
    open: async () => database,
    readKey: async () => 'a'.repeat(64),
    saveKey: async () => { throw new Error('Must not save a key'); },
    randomBytes: async () => { throw new Error('Must not generate a key'); },
  }), /SQLCipher is unavailable/);
  assert.deepEqual(statements, []);
  assert.equal(closed, true);
});

test('rejects malformed stored keys before opening a database', async () => {
  await assert.rejects(() => runSqlCipherProbe({
    open: async () => { throw new Error('Database must not open'); },
    readKey: async () => "bad'; DROP TABLE museum;--",
    saveKey: async () => {},
    randomBytes: async () => new Uint8Array(32),
  }), /Invalid stored encryption key/);
});

test('uses a secure random key and confirms the encrypted probe survives re-open', async () => {
  const events: string[] = [];
  let savedKey: string | null = null;
  const storedKeys: string[] = [];
  let rowExists = false;
  let opens = 0;
  const report = await runSqlCipherProbe({
    open: async () => {
      opens++;
      let keyed = false;
      let foreignKeysOn = false;
      return {
        getFirstAsync: async <T>(sql: string): Promise<T | null> => {
          events.push(sql);
          if (sql === 'PRAGMA cipher_version') return { cipher_version: '4.6.1' } as T;
          if (!keyed) throw new Error('Database read before key');
          if (sql.includes('sqlite_master')) return { count: 1 } as T;
          if (sql.startsWith('SELECT value')) return (rowExists ? { value: 'verified' } : null) as T | null;
          if (sql.startsWith('SELECT COUNT')) return { count: rowExists ? 1 : 0 } as T;
          if (sql === 'PRAGMA foreign_keys') return { foreign_keys: foreignKeysOn ? 1 : 0 } as T;
          throw new Error('Unexpected query');
        },
        execAsync: async (sql: string) => {
          events.push(sql.startsWith('PRAGMA key') ? 'PRAGMA key [redacted]' : sql);
          if (sql.startsWith('PRAGMA key')) keyed = true;
          if (sql === 'PRAGMA foreign_keys = ON') foreignKeysOn = true;
          if (sql.startsWith('INSERT INTO')) rowExists = true;
        },
        closeAsync: async () => {},
      };
    },
    readKey: async () => savedKey,
    saveKey: async (hex) => { savedKey = hex; storedKeys.push(hex); },
    randomBytes: async (count) => new Uint8Array(count).fill(7),
  });
  assert.equal(opens, 2);
  assert.equal(storedKeys[0]?.length, 64);
  assert.equal(report.reopened, true);
  assert.equal(report.rowCount, 1);
  assert.equal(report.foreignKeysEnabled, true);
  assert.equal(events.filter((event) => event === 'PRAGMA foreign_keys = ON').length, 2);
  assert.equal(JSON.stringify(report).includes(storedKeys[0] ?? 'missing'), false);
  assert.equal(events[0], 'PRAGMA cipher_version');
});
