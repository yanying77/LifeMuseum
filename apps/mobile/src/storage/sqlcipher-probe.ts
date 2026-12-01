export interface ProbeDatabase {
  getFirstAsync<T>(sql: string): Promise<T | null>;
  execAsync(sql: string): Promise<void>;
  closeAsync(): Promise<void>;
}

export interface ProbeDependencies {
  open(): Promise<ProbeDatabase>;
  readKey(): Promise<string | null>;
  saveKey(hex: string): Promise<void>;
  randomBytes(count: number): Promise<Uint8Array>;
}

export interface ProbeReport {
  cipherVersion: string;
  reopened: boolean;
  rowCount: number;
  foreignKeysEnabled: boolean;
}

function keyPragma(hex: string): string {
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error('Invalid stored encryption key');
  return `PRAGMA key = "x'${hex}'"`;
}

async function openKeyedDatabase(dependencies: ProbeDependencies, hex: string): Promise<{ db: ProbeDatabase; version: string }> {
  const db = await dependencies.open();
  try {
    const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
    if (!cipher?.cipher_version) throw new Error('SQLCipher is unavailable in this build');
    await db.execAsync(keyPragma(hex));
    await db.getFirstAsync<{ count: number }>('SELECT count(*) AS count FROM sqlite_master');
    await db.execAsync('PRAGMA foreign_keys = ON');
    const foreignKeys = await db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
    if (foreignKeys?.foreign_keys !== 1) throw new Error('Foreign keys are unavailable in this connection');
    return { db, version: cipher.cipher_version };
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}

export async function runSqlCipherProbe(dependencies: ProbeDependencies): Promise<ProbeReport> {
  let hex = await dependencies.readKey();
  if (hex === null) {
    const bytes = await dependencies.randomBytes(32);
    if (bytes.length !== 32) throw new Error('Secure random generator returned wrong length');
    hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    await dependencies.saveKey(hex);
  }
  keyPragma(hex);

  const first = await openKeyedDatabase(dependencies, hex);
  try {
    await first.db.execAsync('PRAGMA journal_mode = WAL');
    await first.db.execAsync('CREATE TABLE IF NOT EXISTS sqlcipher_probe (id INTEGER PRIMARY KEY, value TEXT NOT NULL)');
    await first.db.execAsync("INSERT INTO sqlcipher_probe (id, value) VALUES (1, 'verified') ON CONFLICT(id) DO UPDATE SET value = excluded.value");
  } finally {
    await first.db.closeAsync();
  }

  const second = await openKeyedDatabase(dependencies, hex);
  try {
    const row = await second.db.getFirstAsync<{ value: string }>('SELECT value FROM sqlcipher_probe WHERE id = 1');
    const count = await second.db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM sqlcipher_probe');
    const foreignKeys = await second.db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
    if (row?.value !== 'verified' || count?.count !== 1) throw new Error('Encrypted database re-open check failed');
    return {
      cipherVersion: second.version,
      reopened: true,
      rowCount: count.count,
      foreignKeysEnabled: foreignKeys?.foreign_keys === 1,
    };
  } finally {
    await second.db.closeAsync();
  }
}
