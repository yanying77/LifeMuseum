import { runLifeLightContract } from '@lifemuseum/test-kit';
import { createWebStoreHandle } from './pglite-harness';

runLifeLightContract({ name: 'pglite lifelight', create: createWebStoreHandle });
