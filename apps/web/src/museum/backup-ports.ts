import { createApplicationBackupService, type BackupProgress, type BackupService } from '@lifemuseum/application';
import { createWebId } from '../storage/pglite-store';
import { readMediaBytes, removeMediaKey, writeMediaBytes } from '../storage/web-media-files';
import { getWebStore } from './store-singleton';
import type { WebStoreHandle } from '../storage/pglite-store';

export function createWebBackupService(
  handle: WebStoreHandle,
  onProgress?: (progress: BackupProgress) => void,
): BackupService {
  return createApplicationBackupService({
    store: {
      all: (sql, params) => handle.store.all(sql, params),
      run: (sql, params) => handle.store.run(sql, params),
      transaction: (run) => handle.store.transaction(() => run()),
      integrityCheck: () => handle.store.integrityCheck(),
    },
    media: {
      read: readMediaBytes,
      write: writeMediaBytes,
      remove: removeMediaKey,
    },
    randomBytes: (count) => {
      const bytes = new Uint8Array(count);
      crypto.getRandomValues(bytes);
      return bytes;
    },
    newId: createWebId,
    now: () => Date.now(),
    onProgress,
  });
}

export async function openWebBackupService(onProgress?: (progress: BackupProgress) => void): Promise<BackupService> {
  return createWebBackupService(await getWebStore(), onProgress);
}
