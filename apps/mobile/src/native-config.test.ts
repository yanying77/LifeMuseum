import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { validateNativeConfig } from './native-config.js';

test('rejects a Development Build config that omits SQLCipher', () => {
  const errors = validateNativeConfig({ plugins: [['expo-sqlite', { useSQLCipher: false }]] });
  assert.ok(errors.some((error) => error.includes('SQLCipher')));
});

test('accepts native SQLite encryption, development client, image picker and sharing plugins', () => {
  const errors = validateNativeConfig({
    plugins: [
      'expo-dev-client',
      'expo-image-picker',
      'expo-sharing',
      ['expo-sqlite', { useSQLCipher: true }],
    ],
  });
  assert.deepEqual(errors, []);
});

test('rejects a config that omits the image picker needed by the cinema hall', () => {
  const errors = validateNativeConfig({
    plugins: ['expo-dev-client', 'expo-sharing', ['expo-sqlite', { useSQLCipher: true }]],
  });
  assert.ok(errors.some((error) => error.includes('expo-image-picker')));
});

test('rejects a config that omits the sharing plugin needed by backup export', () => {
  const errors = validateNativeConfig({
    plugins: ['expo-dev-client', 'expo-image-picker', ['expo-sqlite', { useSQLCipher: true }]],
  });
  assert.ok(errors.some((error) => error.includes('expo-sharing')));
});
