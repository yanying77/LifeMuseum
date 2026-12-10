import { createNodeSqliteHandle, runLocalStoreContract } from '@lifemuseum/test-kit';

/**
 * Mobile runs the shared SQLite dialect. This suite executes it on node:sqlite,
 * which is the same engine family, so the SQL, migrations and repository logic
 * are covered here. The expo-sqlite binding, SQLCipher and Keychain stay device
 * gates and are not claimed by this test.
 */
runLocalStoreContract({ name: 'mobile-sqlite', create: () => createNodeSqliteHandle() });
