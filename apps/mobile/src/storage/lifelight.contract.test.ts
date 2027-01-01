import { createNodeSqliteHandle, runLifeLightContract } from '@lifemuseum/test-kit';

runLifeLightContract({ name: 'mobile-sqlite lifelight', create: () => createNodeSqliteHandle() });
