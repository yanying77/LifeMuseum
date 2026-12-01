import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createBuildEnvironment } from './build-web.mjs';

test('disables Next telemetry while preserving the build environment', () => {
  const env = createBuildEnvironment({ APP_ENV: 'development', NEXT_TELEMETRY_DISABLED: '0' });
  assert.equal(env.APP_ENV, 'development');
  assert.equal(env.NEXT_TELEMETRY_DISABLED, '1');
});
