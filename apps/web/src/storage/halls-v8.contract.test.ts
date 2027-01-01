import { runHallsV8Contract } from '@lifemuseum/test-kit';
import { createWebStoreHandle } from './pglite-harness';

runHallsV8Contract({
  name: 'pglite objects, events & wishes',
  create: () => createWebStoreHandle(),
});
