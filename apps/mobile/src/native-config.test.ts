import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { validateNativeConfig } from './native-config.js';

test('rejects a Development Build config that omits SQLCipher', () => {
  const errors = validateNativeConfig({ plugins: [['expo-sqlite', { useSQLCipher: false }]] });
  assert.ok(errors.some((error) => error.includes('SQLCipher')));
});

test('accepts both native SQLite encryption and development client plugins', () => {
  const errors = validateNativeConfig({
    plugins: ['expo-dev-client', ['expo-sqlite', { useSQLCipher: true }]],
  });
  assert.deepEqual(errors, []);
});
