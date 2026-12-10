import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { StoreHandle } from '@lifemuseum/test-kit';
import { openWebStore } from './pglite-store';

/** Test-only PGlite location on the filesystem; browser uses IndexedDB. */
export async function createWebStoreHandle(): Promise<StoreHandle> {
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
