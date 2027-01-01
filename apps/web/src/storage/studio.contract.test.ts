import { runStudioContract } from '@lifemuseum/test-kit';
import { createWebStoreHandle } from './pglite-harness';

runStudioContract({ name: 'pglite studio', create: createWebStoreHandle });
