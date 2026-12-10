import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { backupFileName, hasBackupExtension } from './backup-file-names';

test('backup file names stay safe and keep the .lifemuseum extension', () => {
  const name = backupFileName('我的/博物馆: 2026', Date.UTC(2026, 11, 10));
  assert.equal(name, 'lifemuseum-我的-博物馆- 2026-2026-12-10.lifemuseum');
  assert.ok(hasBackupExtension(name));
});

test('backup file names fall back when the museum name is empty', () => {
  const name = backupFileName('   ', Date.UTC(2026, 0, 1));
  assert.equal(name, 'lifemuseum-museum-2026-01-01.lifemuseum');
});

test('backup picker rejects unrelated files', () => {
  assert.equal(hasBackupExtension('archive.LIFEMUSEUM'), true);
  assert.equal(hasBackupExtension('notes.txt'), false);
});
