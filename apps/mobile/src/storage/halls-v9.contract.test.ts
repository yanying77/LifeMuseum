import { createNodeSqliteHandle, runHallsV9Contract } from '@lifemuseum/test-kit';

runHallsV9Contract({
  name: 'mobile-sqlite final 5 halls (work, pets, social, life & experience)',
  create: () => createNodeSqliteHandle(),
});
