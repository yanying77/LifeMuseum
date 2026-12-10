import { runGeoContract } from '@lifemuseum/test-kit';
import { createWebStoreHandle } from './pglite-harness';

runGeoContract({ name: 'pglite geo', create: createWebStoreHandle });
