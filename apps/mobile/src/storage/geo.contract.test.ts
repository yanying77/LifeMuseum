import { createNodeSqliteHandle, runGeoContract } from '@lifemuseum/test-kit';

runGeoContract({ name: 'mobile-sqlite geo', create: () => createNodeSqliteHandle() });
