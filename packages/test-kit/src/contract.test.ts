import { runLocalStoreContract } from './contract';
import { createNodeSqliteHandle } from './sqlite-harness';

runLocalStoreContract({ name: 'node-sqlite', create: () => createNodeSqliteHandle() });
