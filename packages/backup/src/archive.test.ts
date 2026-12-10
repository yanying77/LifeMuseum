import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { decodeArchive, encodeArchive } from './archive';
import { base64ToBytes, bytesToBase64, bytesToUtf8, sha256Hex } from './encoding';
import type { BackupManifest } from './types';

const MANIFEST: BackupManifest = {
  format: 'lifemuseum-backup',
  containerVersion: 1,
  schemaVersion: 1,
  createdAt: 1_800_000_000_000,
  appVersion: '0.0.1',
  museum: { id: 'museum-1', name: '我的人生博物馆', profileId: 'profile-1' },
  counts: { tables: {}, records: 2, media: 1, mediaBytes: 5 },
  media: [{
    assetId: 'asset-1',
    relativePath: 'media/museum-1/asset-1.jpg',
    mimeType: 'image/jpeg',
    byteSize: 5,
    sha256: '',
  }],
  payloadDigest: 'pending',
};

function randomSource(seed: number): (count: number) => Uint8Array {
  let counter = seed;
  return (count) => {
    const bytes = new Uint8Array(count);
    for (let index = 0; index < count; index += 1) {
      bytes[index] = (counter++ * 31 + index * 17) % 256;
    }
    return bytes;
  };
}

async function makeArchive(seed = 1, passphrase = 'correct horse battery') {
  const bytes = new Uint8Array([1, 2, 3, 4, 5]);
  const manifest: BackupManifest = {
    ...MANIFEST,
    media: [{ ...MANIFEST.media[0]!, sha256: sha256Hex(bytes) }],
  };
  return encodeArchive({
    manifest,
    database: { schemaVersion: 1, tables: {} },
    media: new Map([['media/asset-1', bytes]]),
    passphrase,
    randomBytes: randomSource(seed),
    kdf: { t: 1, m: 8, p: 1 },
  });
}

test('base64 helper is byte-exact for Unicode input', () => {
  const bytes = new TextEncoder().encode('海边 🎬 café');
  assert.deepEqual(base64ToBytes(bytesToBase64(bytes)), bytes);
  assert.equal(bytesToUtf8(bytes), '海边 🎬 café');
});

test('archive round-trips manifest, database and media with per-item encryption', async () => {
  const { bytes } = await makeArchive();
  const decoded = await decodeArchive({ container: bytes, passphrase: 'correct horse battery' });
  assert.equal(decoded.manifest.museum.name, '我的人生博物馆');
  assert.deepEqual(decoded.media.get('media/museum-1/asset-1.jpg'), new Uint8Array([1, 2, 3, 4, 5]));
  assert.equal(decoded.header.json.itemCount, 4);
  assert.equal(decoded.containerSha256.length, 64);
});

test('wrong passphrase and a flipped ciphertext byte share one generic failure', async () => {
  const { bytes } = await makeArchive();
  const flipped = Uint8Array.from(bytes);
  flipped[flipped.length - 40] = (flipped[flipped.length - 40] ?? 0) ^ 1;

  await assert.rejects(
    decodeArchive({ container: bytes, passphrase: 'wrong passphrase' }),
    (error: unknown) => error instanceof Error && error.message === '备份无法解密或已损坏',
  );
  await assert.rejects(
    decodeArchive({ container: flipped, passphrase: 'correct horse battery' }),
    (error: unknown) => error instanceof Error && error.message === '备份无法解密或已损坏',
  );
});

test('same passphrase with different randomness produces different containers', async () => {
  const first = await makeArchive(11);
  const second = await makeArchive(12);
  assert.notDeepEqual(first.bytes, second.bytes);
  assert.notEqual(first.suite.kdf.salt, second.suite.kdf.salt);
});

test('truncated header is rejected before key derivation', async () => {
  const { bytes } = await makeArchive();
  await assert.rejects(
    decodeArchive({ container: bytes.slice(0, 4), passphrase: 'correct horse battery' }),
    /Not a LifeMuseum backup/,
  );
});
