import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const workflow = readFileSync(join(import.meta.dirname, '../.github/workflows/ci.yml'), 'utf8');

test('keeps locked install and native prebuild in the default CI gates', () => {
  assert.match(workflow, /pnpm install --frozen-lockfile/);
  assert.match(workflow, /pnpm verify/);
  assert.match(workflow, /expo prebuild --platform android --no-install/);
  assert.match(workflow, /expo prebuild --platform ios --no-install/);
});

test('offers manual Android debug APK and unsigned iOS simulator app artifacts', () => {
  assert.match(workflow, /android-apk:\n\s+if: github\.event_name == 'workflow_dispatch'/);
  assert.match(workflow, /:app:assembleDebug/);
  assert.match(workflow, /ios-simulator:\n\s+if: github\.event_name == 'workflow_dispatch'/);
  assert.match(workflow, /-sdk iphonesimulator/);
  assert.match(workflow, /CODE_SIGNING_ALLOWED=NO/);
  assert.match(workflow, /lifemuseum-ios-simulator-development\.zip/);
});
