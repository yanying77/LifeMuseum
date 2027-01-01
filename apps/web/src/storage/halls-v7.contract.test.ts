import { runHallsV7Contract } from '@lifemuseum/test-kit';
import { createWebStoreHandle } from './pglite-harness';

runHallsV7Contract({
  name: 'pglite gaming, food & self',
  create: () => createWebStoreHandle(),
});
