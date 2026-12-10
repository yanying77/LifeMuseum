import { runLocalStoreContract } from '@lifemuseum/test-kit';
import { createWebStoreHandle } from './pglite-harness';

/**
 * The same store contract as Mobile, executed against real PGlite on the
 * filesystem. Browser IndexedDB is covered by the storage spike, not this suite.
 */
runLocalStoreContract({ name: 'pglite', create: createWebStoreHandle });
