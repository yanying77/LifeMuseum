import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function createBuildEnvironment(parent) {
  return { ...parent, NEXT_TELEMETRY_DISABLED: '1' };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const web = join(root, 'apps/web');
  const requireFromWeb = createRequire(join(web, 'package.json'));
  const nextCli = requireFromWeb.resolve('next/dist/bin/next');
  const result = spawnSync(process.execPath, [nextCli, 'build'], {
    cwd: web,
    env: createBuildEnvironment(process.env),
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
