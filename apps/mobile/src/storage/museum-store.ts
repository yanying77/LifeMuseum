import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { SqlLocalStore, createRepositories, createUuidV7, type Repositories } from '@lifemuseum/local-store';
import { createExpoSqliteDriver } from './expo-sqlite-driver';
import { resolveDatabaseKey, resolveDeviceId } from './secure-identity';

export const DATABASE_NAME = 'lifemuseum.db';

export interface MobileStoreHandle {
  readonly store: SqlLocalStore;
  readonly repositories: Repositories;
  close(): Promise<void>;
}

const identityDependencies = {
  secure: {
    read: (key: string) => SecureStore.getItemAsync(key),
    write: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  },
  randomBytes: (count: number) => Crypto.getRandomBytes(count),
  newId: () => createUuidV7(Date.now(), (bytes) => bytes.set(Crypto.getRandomBytes(16))),
};

export function createMobileId(): string {
  return createUuidV7(Date.now(), (bytes) => bytes.set(Crypto.getRandomBytes(16)));
}

/**
 * The real device database: SQLCipher-encrypted, key held in Keychain/Keystore,
 * foreign keys re-enabled on every connection. No account and no network.
 */
export async function openMobileStore(): Promise<MobileStoreHandle> {
  const encryptionKey = await resolveDatabaseKey(identityDependencies);
  const deviceId = await resolveDeviceId(identityDependencies);
  const driver = await createExpoSqliteDriver({ databaseName: DATABASE_NAME, encryptionKey });
  const store = new SqlLocalStore({
    driver,
    hashSql: (sql) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, sql, { encoding: Crypto.CryptoEncoding.HEX }),
    newId: identityDependencies.newId,
    deviceId,
  });
  await store.initialize();
  return {
    store,
    repositories: createRepositories(store),
    close: () => store.close(),
  };
}
