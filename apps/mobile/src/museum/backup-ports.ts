import {
  createApplicationBackupService,
  type BackupProgress,
  type BackupService,
} from '@lifemuseum/application';
import * as Crypto from 'expo-crypto';
import type { MobileStoreHandle } from '../storage/museum-store';
import { createMobileId } from '../storage/museum-store';
import {
  readBackupMediaBytes,
  removeBackupMediaFile,
  writeBackupMediaBytes,
} from '../storage/mobile-media-files';

export function createMobileBackupService(
  handle: MobileStoreHandle,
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
      read: readBackupMediaBytes,
      write: writeBackupMediaBytes,
      remove: removeBackupMediaFile,
    },
    randomBytes: (count) => Crypto.getRandomBytes(count),
    newId: createMobileId,
    now: () => Date.now(),
    onProgress,
  });
}
