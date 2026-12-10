import { openWebStore, type WebStoreHandle } from '../storage/pglite-store';

let pending: Promise<WebStoreHandle> | null = null;

/**
 * One connection per page. React Strict Mode mounts effects twice in development,
 * and opening PGlite twice would race on the same IndexedDB database.
 */
export function getWebStore(): Promise<WebStoreHandle> {
  pending ??= openWebStore();
  return pending;
}
