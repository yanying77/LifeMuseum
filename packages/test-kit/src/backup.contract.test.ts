import { createNodeSqliteHandle, runBackupContract } from './index';

runBackupContract({ name: 'node-sqlite backup', create: () => createNodeSqliteHandle() });
