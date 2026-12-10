import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SqlLocalStore, createRepositories, createUuidV7 } from '@lifemuseum/local-store';
import type { StoreHandle } from './contract';
import { createNodeSqliteDriver, nodeRandomFill, sha256Hex } from './node-sqlite-driver';

export interface SqliteHarnessOptions {
  readonly location?: string;
  readonly deviceId?: string;
}

/**
 * Opens a real SQLite file through node:sqlite. Each call uses a fresh directory
 * unless a location is supplied, so tests never share state.
 */
export async function createNodeSqliteHandle(options: SqliteHarnessOptions = {}): Promise<StoreHandle> {
  const directory = options.location ?? mkdtempSync(join(tmpdir(), 'lifemuseum-sqlite-'));
  const file = join(directory, 'museum.db');
  let disposed = false;

  const open = async (): Promise<StoreHandle> => {
    const store = new SqlLocalStore({
      driver: createNodeSqliteDriver(file),
      hashSql: sha256Hex,
      newId: () => createUuidV7(Date.now(), nodeRandomFill),
      deviceId: options.deviceId ?? 'test-device',
    });
    await store.initialize();
    return {
      store,
      repositories: createRepositories(store),
      reopen: async () => {
        await store.close();
        return open();
      },
      dispose: async () => {
        await store.close();
        if (disposed) return;
        disposed = true;
        rmSync(directory, { recursive: true, force: true });
      },
    };
  };

  return open();
}
