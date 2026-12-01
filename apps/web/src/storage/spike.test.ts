import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { openSpikeStore, readBrowserStorageStatus } from './spike';

test('memory PGlite writes unicode and rolls back a failed transaction', async () => {
  const store = await openSpikeStore('memory://');
  try {
    const saved = await store.add('一次电影记录 🎞️');
    assert.equal((await store.list())[0]?.body, saved.body);
    assert.equal(await store.rollbackProbe(), true);
    assert.equal((await store.list()).length, 1);
    await assert.rejects(() => store.add(' '), RangeError);
  } finally {
    await store.close();
  }
});

test('browser storage status does not pretend persistence in a non-browser runtime', async () => {
  assert.deepEqual(await readBrowserStorageStatus(), {
    supported: false,
    usage: null,
    quota: null,
    persisted: null,
  });
});
