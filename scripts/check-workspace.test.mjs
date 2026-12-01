import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkWorkspace } from './check-workspace.mjs';

test('reports missing app/package directories instead of silently accepting a partial workspace', () => {
  const root = mkdtempSync(join(tmpdir(), 'lifemuseum-workspace-'));
  try {
    writeFileSync(join(root, 'package.json'), '{"name":"lifemuseum","private":true}');
    const issues = checkWorkspace(root);
    assert.ok(issues.some((issue) => issue.includes('apps/mobile')));
    assert.ok(issues.some((issue) => issue.includes('packages/domain')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('rejects public environment variables with secret-looking names', () => {
  const root = mkdtempSync(join(tmpdir(), 'lifemuseum-workspace-'));
  try {
    mkdirSync(join(root, 'apps/mobile'), { recursive: true });
    writeFileSync(join(root, 'package.json'), '{"name":"lifemuseum","private":true}');
    writeFileSync(join(root, '.env.example'), 'EXPO_PUBLIC_API_SECRET=unsafe\n');
    const issues = checkWorkspace(root);
    assert.ok(issues.some((issue) => issue.includes('EXPO_PUBLIC_API_SECRET')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('detects a toolchain snapshot that does not match the locked Node version', () => {
  const root = mkdtempSync(join(tmpdir(), 'lifemuseum-workspace-'));
  try {
    mkdirSync(join(root, 'docs'), { recursive: true });
    writeFileSync(join(root, '.node-version'), '24.21.0\n');
    writeFileSync(join(root, 'package.json'), '{"name":"lifemuseum","private":true,"packageManager":"pnpm@10.17.1"}');
    writeFileSync(join(root, 'docs/toolchain-snapshot.json'), '{"node":"23.9.0","pnpm":"10.17.1"}');
    assert.ok(checkWorkspace(root).some((issue) => issue.includes('Node toolchain mismatch')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('accepts Git CRLF checkout of the same reviewed LF lockfile', () => {
  const root = mkdtempSync(join(tmpdir(), 'lifemuseum-workspace-'));
  try {
    mkdirSync(join(root, 'docs'), { recursive: true });
    const reviewed = 'lockfileVersion: 9.0\nimporters:\n  .: {}\n';
    const digest = createHash('sha256').update(reviewed).digest('hex');
    writeFileSync(join(root, 'pnpm-lock.yaml'), reviewed.replace(/\n/g, '\r\n'));
    writeFileSync(join(root, 'docs/toolchain-snapshot.json'), JSON.stringify({ lockfileSha256: digest }));
    assert.equal(checkWorkspace(root).filter((issue) => issue.includes('Lockfile hash mismatch')).length, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
