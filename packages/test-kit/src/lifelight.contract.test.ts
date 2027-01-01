import { createNodeSqliteHandle, runLifeLightContract } from './index';

runLifeLightContract({ name: 'node-sqlite lifelight', create: () => createNodeSqliteHandle() });
