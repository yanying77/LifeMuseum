import { createNodeSqliteHandle, runCinemaContract } from './index';

runCinemaContract({ name: 'node-sqlite cinema', create: () => createNodeSqliteHandle() });
