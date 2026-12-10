import {
  SqlLocalStore,
  createRepositories,
  createUuidV7,
  type RandomFill,
  type Repositories,
} from '@lifemuseum/local-store';
import { createPgliteDriver } from './pglite-driver';

export interface WebStoreHandle {
  readonly store: SqlLocalStore;
  readonly repositories: Repositories;
  close(): Promise<void>;
}

export interface WebStoreOptions {
  /** Defaults to the IndexedDB-backed database in a browser. */
  readonly location?: string;
  /** Supplied by tests; browsers derive and persist one. */
  readonly deviceId?: string;
}

const DEVICE_ID_KEY = 'lifemuseum.device-id';
const DEFAULT_LOCATION = 'idb://lifemuseum-v0';

const fillRandom: RandomFill = (bytes) => {
  globalThis.crypto.getRandomValues(bytes);
};

export function createWebId(): string {
  return createUuidV7(Date.now(), fillRandom);
}

async function hashSql(sql: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(sql));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function resolveDeviceId(explicit?: string): string {
  if (explicit) return explicit;
  try {
    const existing = globalThis.localStorage?.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const created = createUuidV7(Date.now(), fillRandom);
    globalThis.localStorage?.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    // Private mode or blocked storage: keep the id for this session only.
    return createUuidV7(Date.now(), fillRandom);
  }
}

/**
 * Opens the browser database and brings it to the current schema. Every call
 * returns a new connection; the data itself lives in IndexedDB.
 */
export async function openWebStore(options: WebStoreOptions = {}): Promise<WebStoreHandle> {
  const driver = await createPgliteDriver(options.location ?? DEFAULT_LOCATION);
  const store = new SqlLocalStore({
    driver,
    hashSql,
    newId: () => createUuidV7(Date.now(), fillRandom),
    deviceId: resolveDeviceId(options.deviceId),
  });
  await store.initialize();
  return {
    store,
    repositories: createRepositories(store),
    close: () => store.close(),
  };
}
