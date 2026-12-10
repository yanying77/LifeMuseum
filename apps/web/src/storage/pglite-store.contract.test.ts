import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runLocalStoreContract, type StoreHandle } from '@lifemuseum/test-kit';
import { openWebStore } from './pglite-store';

/**
 * Runs the exact same contract as Mobile against the real PGlite engine on the
 * filesystem. The browser storage binding (IndexedDB) is covered separately by
 * the storage spike, not by this suite.
 */
async function createHandle(): Promise<StoreHandle> {
  const directory = mkdtempSync(join(tmpdir(), 'lifemuseum-pg-'));
  let disposed = false;

  const open = async (): Promise<StoreHandle> => {
    const handle = await openWebStore({ location: directory, deviceId: 'web-test-device' });
    return {
      store: handle.store,
      repositories: handle.repositories,
      reopen: async () => {
        await handle.close();
        return open();
      },
      dispose: async () => {
        await handle.close();
        if (disposed) return;
        disposed = true;
        rmSync(directory, { recursive: true, force: true });
      },
    };
  };

  return open();
}

runLocalStoreContract({ name: 'pglite', create: createHandle });
