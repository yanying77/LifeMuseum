import { createNodeSqliteHandle, runStudioContract } from './index';

runStudioContract({ name: 'node-sqlite studio', create: () => createNodeSqliteHandle() });
