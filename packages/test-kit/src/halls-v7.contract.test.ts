import { createNodeSqliteHandle, runHallsV7Contract } from './index';

runHallsV7Contract({ name: 'node-sqlite gaming, food & self', create: () => createNodeSqliteHandle() });
