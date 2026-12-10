import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const requiredDirectories = [
  'apps/mobile', 'apps/web', 'apps/api',
  'packages/domain', 'packages/contracts', 'packages/application',
  'packages/design-tokens', 'packages/db-schema',
  'packages/hall-registry', 'packages/local-store', 'packages/test-kit',
  'packages/catalog-fixture', 'packages/backup', 'packages/geo-fixture',
];

export function checkWorkspace(root) {
  const issues = [];
  for (const dir of requiredDirectories) {
    if (!existsSync(join(root, dir, 'package.json'))) {
      issues.push(`Missing workspace package: ${dir}`);
    }
  }

  const manifests = ['package.json', ...requiredDirectories.map((dir) => `${dir}/package.json`)];
  for (const manifest of manifests) {
    const file = join(root, manifest);
    if (!existsSync(file)) continue;
    let parsed;
    try {
      parsed = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      issues.push(`Invalid JSON: ${manifest}`);
      continue;
    }
    for (const section of ['dependencies', 'devDependencies']) {
      for (const [name, version] of Object.entries(parsed[section] ?? {})) {
        if (typeof version !== 'string' || !/^(\d+\.\d+\.\d+|workspace:\*)$/.test(version)) {
          issues.push(`Unpinned ${section} version: ${manifest} ${name}=${version}`);
        }
      }
    }
  }

  const envFile = join(root, '.env.example');
  if (existsSync(envFile)) {
    for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*((?:EXPO_PUBLIC|NEXT_PUBLIC)_[A-Z0-9_]+)\s*=/);
      if (match && /(?:SECRET|PASSWORD|TOKEN|PRIVATE_KEY|API_KEY|DATABASE_KEY)/.test(match[1])) {
        issues.push(`Public environment variable resembles a secret: ${match[1]}`);
      }
    }
  }

  const snapshotFile = join(root, 'docs/toolchain-snapshot.json');
  const nodeFile = join(root, '.node-version');
  if (existsSync(snapshotFile)) {
    try {
      const snapshot = JSON.parse(readFileSync(snapshotFile, 'utf8'));
      if (existsSync(nodeFile) && snapshot.node !== readFileSync(nodeFile, 'utf8').trim()) {
        issues.push('Node toolchain mismatch: snapshot differs from .node-version');
      }
      const rootManifest = join(root, 'package.json');
      if (existsSync(rootManifest)) {
        const pkg = JSON.parse(readFileSync(rootManifest, 'utf8'));
        if (pkg.packageManager !== `pnpm@${snapshot.pnpm}`) {
          issues.push('pnpm toolchain mismatch: snapshot differs from packageManager');
        }
      }
      const lockFile = join(root, 'pnpm-lock.yaml');
      if (existsSync(lockFile)) {
        const reviewedText = readFileSync(lockFile, 'utf8').replace(/\r\n/g, '\n');
        const digest = createHash('sha256').update(reviewedText, 'utf8').digest('hex');
        if (snapshot.lockfileSha256 !== digest) {
          issues.push('Lockfile hash mismatch: update toolchain snapshot after reviewing dependency change');
        }
      }
    } catch {
      issues.push('Invalid toolchain snapshot JSON');
    }
  }
  return issues;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const issues = checkWorkspace(root);
  if (issues.length) {
    process.stderr.write(`${issues.join('\n')}\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write('Workspace structure and configuration are valid.\n');
  }
}
