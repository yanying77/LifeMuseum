import { runCinemaContract } from '@lifemuseum/test-kit';
import { createWebStoreHandle } from './pglite-harness';

runCinemaContract({ name: 'pglite cinema', create: createWebStoreHandle });
