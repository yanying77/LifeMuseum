import { runNovelMusicContract } from '@lifemuseum/test-kit';
import { createWebStoreHandle } from './pglite-harness';

runNovelMusicContract({ name: 'pglite novel & music', create: createWebStoreHandle });
