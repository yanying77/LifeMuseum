import { runHallsV9Contract } from '@lifemuseum/test-kit';
import { createWebStoreHandle } from './pglite-harness';

runHallsV9Contract({
  name: 'pglite work, pets, social, life & experience',
  create: () => createWebStoreHandle(),
});
