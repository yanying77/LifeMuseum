import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DATABASE_KEY_NAME, DEVICE_ID_NAME, resolveDatabaseKey, resolveDeviceId } from './secure-identity';

function memoryStore(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    read: async (key: string) => values.get(key) ?? null,
    write: async (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

const fixedRandom = {
  randomBytes: (count: number) => new Uint8Array(count).fill(7),
  newId: () => '01999a01-72ab-7f11-8ba8-4db8b7850191',
};

test('creates a 32-byte key once and reuses it on the next launch', async () => {
  const secure = memoryStore();
  const first = await resolveDatabaseKey({ secure, ...fixedRandom });
  assert.match(first, /^[0-9a-f]{64}$/);
  const second = await resolveDatabaseKey({ secure, ...fixedRandom });
  assert.equal(second, first);
  assert.equal(secure.values.get(DATABASE_KEY_NAME), first);
});

test('a corrupt stored key is refused instead of silently replaced', async () => {
  const secure = memoryStore({ [DATABASE_KEY_NAME]: 'not-a-key' });
  await assert.rejects(
    () => resolveDatabaseKey({ secure, ...fixedRandom }),
    /refusing to create a replacement/,
  );
});

test('device id is stable and generated through the injected id source', async () => {
  const secure = memoryStore();
  const first = await resolveDeviceId({ secure, ...fixedRandom });
  assert.equal(first, fixedRandom.newId());
  const second = await resolveDeviceId({ secure, ...fixedRandom });
  assert.equal(second, first);
  assert.equal(secure.values.get(DEVICE_ID_NAME), first);
});
