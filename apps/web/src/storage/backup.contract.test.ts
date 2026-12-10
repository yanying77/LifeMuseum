import { runBackupContract } from '@lifemuseum/test-kit';
import { createWebStoreHandle } from './pglite-harness';

runBackupContract({ name: 'pglite backup', create: createWebStoreHandle });
