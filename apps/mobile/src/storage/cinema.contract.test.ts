import { createNodeSqliteHandle, runCinemaContract } from '@lifemuseum/test-kit';

runCinemaContract({ name: 'mobile-sqlite cinema', create: () => createNodeSqliteHandle() });
