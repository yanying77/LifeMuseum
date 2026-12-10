export interface SecureValueStore {
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
}

export interface IdentityDependencies {
  readonly secure: SecureValueStore;
  randomBytes(count: number): Uint8Array;
  newId(): string;
}

export const DATABASE_KEY_NAME = 'lifemuseum.database-key';
export const DEVICE_ID_NAME = 'lifemuseum.device-id';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * The SQLCipher key lives in Keychain/Keystore and nowhere else. If the stored
 * value is corrupt we refuse to continue instead of generating a replacement,
 * because a new key would silently look like "all my records are gone".
 */
export async function resolveDatabaseKey(deps: IdentityDependencies): Promise<string> {
  const existing = await deps.secure.read(DATABASE_KEY_NAME);
  if (existing !== null) {
    if (!/^[0-9a-f]{64}$/i.test(existing)) {
      throw new Error('Stored database key is unreadable; refusing to create a replacement');
    }
    return existing;
  }
  const bytes = deps.randomBytes(32);
  if (bytes.length !== 32) throw new Error('Secure random generator returned the wrong length');
  const created = toHex(bytes);
  await deps.secure.write(DATABASE_KEY_NAME, created);
  return created;
}

export async function resolveDeviceId(deps: IdentityDependencies): Promise<string> {
  const existing = await deps.secure.read(DEVICE_ID_NAME);
  if (existing) return existing;
  const created = deps.newId();
  await deps.secure.write(DEVICE_ID_NAME, created);
  return created;
}
