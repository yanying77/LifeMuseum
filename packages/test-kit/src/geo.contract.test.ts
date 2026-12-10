import { createNodeSqliteHandle, runGeoContract } from './index';

runGeoContract({ name: 'node-sqlite geo', create: () => createNodeSqliteHandle() });
