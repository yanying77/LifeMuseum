import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateNativeConfig } from '../apps/mobile/src/native-config.js';

const workspace = join(dirname(fileURLToPath(import.meta.url)), '..');
const mobile = join(workspace, 'apps/mobile');
const raw = execSync('pnpm exec expo config --type prebuild --json', {
  cwd: mobile,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'inherit'],
});
const config = JSON.parse(raw);
const errors = validateNativeConfig(config);
if (!config.android?.package || !config.ios?.bundleIdentifier) {
  errors.push('Both iOS bundle identifier and Android package are required');
}
if (errors.length) {
  process.stderr.write(`${errors.join('\n')}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`Expo native config verified for ${config.ios.bundleIdentifier} / ${config.android.package}.\n`);
}
