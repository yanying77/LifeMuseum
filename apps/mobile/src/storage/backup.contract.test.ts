import { createNodeSqliteHandle, runBackupContract } from '@lifemuseum/test-kit';

runBackupContract({ name: 'mobile-sqlite backup', create: () => createNodeSqliteHandle() });
