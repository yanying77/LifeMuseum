import { createNodeSqliteHandle, runHallsV8Contract } from '@lifemuseum/test-kit';

runHallsV8Contract({
  name: 'mobile-sqlite objects, events & wishes',
  create: () => createNodeSqliteHandle(),
});
