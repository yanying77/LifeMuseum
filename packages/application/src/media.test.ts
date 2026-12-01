import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import type { MediaAssetPort, MediaAssetRecord, MediaFilePort, StagedMedia } from '@lifemuseum/contracts';
import { importMedia } from './media';

function fixture() {
  const temporary = new Map<string, Uint8Array>();
  const permanent = new Map<string, Uint8Array>();
  const assetsByHash = new Map<string, MediaAssetRecord>();
  let serial = 0;
  let failCommit = false;
  let failActivate = false;
  const files: MediaFilePort<Uint8Array> = {
    stage: async (bytes) => {
      const token = `temp-${++serial}`;
      temporary.set(token, bytes);
      return {
        token, kind: 'image', mimeType: 'image/png', byteSize: bytes.byteLength,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      };
    },
    commit: async (staged, relativePath) => {
      if (failCommit) throw new Error('disk full');
      const bytes = temporary.get(staged.token);
      if (!bytes) throw new Error('Missing temporary file');
      permanent.set(relativePath, bytes);
      temporary.delete(staged.token);
    },
    discard: async (staged) => { temporary.delete(staged.token); },
    removeCommitted: async (relativePath) => { permanent.delete(relativePath); },
  };
  const assets: MediaAssetPort = {
    reserve: async (input) => {
      const key = `${input.museumId}:${input.sha256}:${input.byteSize}:${input.mimeType}`;
      const existing = assetsByHash.get(key);
      if (existing) return { kind: 'existing', asset: existing };
      const id = `asset-${++serial}`;
      const asset: MediaAssetRecord = {
        id, museumId: input.museumId, kind: input.kind, mimeType: input.mimeType,
        byteSize: input.byteSize, sha256: input.sha256,
        localRelativePath: `media/${id}`, lifecycleState: 'importing',
      };
      assetsByHash.set(key, asset);
      return { kind: 'created', asset };
    },
    activate: async (id) => {
      if (failActivate) throw new Error('database commit failed');
      for (const [key, value] of assetsByHash) {
        if (value.id === id) assetsByHash.set(key, { ...value, lifecycleState: 'active' });
      }
    },
    abandon: async (id) => {
      for (const [key, value] of assetsByHash) {
        if (value.id === id) assetsByHash.delete(key);
      }
    },
  };
  return { files, assets, temporary, permanent, assetsByHash, setFailCommit: () => { failCommit = true; }, setFailActivate: () => { failActivate = true; } };
}

test('identical bytes reuse one asset and leave no temporary copy', async () => {
  const store = fixture();
  const bytes = new TextEncoder().encode('synthetic image bytes');
  const first = await importMedia('museum-1', bytes, store.files, store.assets);
  const second = await importMedia('museum-1', bytes, store.files, store.assets);
  assert.equal(first.reused, false);
  assert.equal(second.reused, true);
  assert.equal(second.asset.id, first.asset.id);
  assert.equal(store.permanent.size, 1);
  assert.equal(store.temporary.size, 0);
  assert.equal(first.asset.lifecycleState, 'active');
});

test('failed atomic move discards temporary file and reserved database row', async () => {
  const store = fixture();
  store.setFailCommit();
  await assert.rejects(() => importMedia('museum-1', new Uint8Array([1, 2]), store.files, store.assets), /disk full/);
  assert.equal(store.temporary.size, 0);
  assert.equal(store.permanent.size, 0);
  assert.equal(store.assetsByHash.size, 0);
});

test('failed activation removes committed file and reserved row', async () => {
  const store = fixture();
  store.setFailActivate();
  await assert.rejects(() => importMedia('museum-1', new Uint8Array([3, 4]), store.files, store.assets), /database commit failed/);
  assert.equal(store.temporary.size, 0);
  assert.equal(store.permanent.size, 0);
  assert.equal(store.assetsByHash.size, 0);
});

test('invalid staged digest is discarded before database reservation', async () => {
  const store = fixture();
  const invalidFiles: MediaFilePort<Uint8Array> = {
    ...store.files,
    stage: async (bytes): Promise<StagedMedia> => {
      const staged = await store.files.stage(bytes);
      return { ...staged, sha256: 'bad' };
    },
  };
  await assert.rejects(() => importMedia('museum-1', new Uint8Array([5]), invalidFiles, store.assets), /SHA-256/);
  assert.equal(store.temporary.size, 0);
  assert.equal(store.assetsByHash.size, 0);
});
