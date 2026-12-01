import { PGlite } from '@electric-sql/pglite';

const schema = `
  CREATE TABLE IF NOT EXISTS storage_spike_record (
    id TEXT PRIMARY KEY,
    body TEXT NOT NULL,
    created_at BIGINT NOT NULL
  );
`;

export interface SpikeRecord {
  id: string;
  body: string;
  created_at: number;
}

export interface SpikeStore {
  add(body: string): Promise<SpikeRecord>;
  list(): Promise<SpikeRecord[]>;
  rollbackProbe(): Promise<boolean>;
  close(): Promise<void>;
}

export async function openSpikeStore(dataDir: string): Promise<SpikeStore> {
  const db = await PGlite.create(dataDir);
  try {
    await db.exec(schema);
  } catch (error) {
    await db.close();
    throw error;
  }

  return {
    async add(body) {
      const value = body.trim();
      if (!value || value.length > 500) throw new RangeError('Record must contain 1–500 characters');
      const record = { id: crypto.randomUUID(), body: value, created_at: Date.now() };
      await db.query(
        'INSERT INTO storage_spike_record (id, body, created_at) VALUES ($1, $2, $3)',
        [record.id, record.body, record.created_at],
      );
      return record;
    },
    async list() {
      const result = await db.query<SpikeRecord>(
        'SELECT id, body, created_at FROM storage_spike_record ORDER BY created_at, id',
      );
      return result.rows;
    },
    async rollbackProbe() {
      const id = crypto.randomUUID();
      try {
        await db.transaction(async (tx) => {
          await tx.query(
            'INSERT INTO storage_spike_record (id, body, created_at) VALUES ($1, $2, $3)',
            [id, 'rollback-probe', Date.now()],
          );
          throw new Error('Intentional rollback');
        });
      } catch (error) {
        if (!(error instanceof Error) || error.message !== 'Intentional rollback') throw error;
      }
      const result = await db.query<{ count: number }>(
        'SELECT COUNT(*)::int AS count FROM storage_spike_record WHERE id = $1',
        [id],
      );
      return result.rows[0]?.count === 0;
    },
    close: () => db.close(),
  };
}

export async function readBrowserStorageStatus(): Promise<{
  supported: boolean;
  usage: number | null;
  quota: number | null;
  persisted: boolean | null;
}> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return { supported: false, usage: null, quota: null, persisted: null };
  }
  const [estimate, persisted] = await Promise.all([
    navigator.storage.estimate().catch(() => null),
    navigator.storage.persisted?.().catch(() => null) ?? Promise.resolve(null),
  ]);
  return {
    supported: true,
    usage: estimate?.usage ?? null,
    quota: estimate?.quota ?? null,
    persisted,
  };
}
