import { gcm } from '@noble/ciphers/aes.js';
import { argon2idAsync } from '@noble/hashes/argon2.js';
import {
  asciiToBytes, base64ToBytes, bytesToBase64, bytesToUtf8, concatBytes,
  readUint16, readUint32, sha256Hex, uint16Bytes, uint32Bytes, utf8ToBytes,
} from './encoding';
import { safeRelativePath } from './tables';
import {
  BackupError,
  type BackupKdfParams,
  type BackupLimits,
  type BackupManifest,
  type BackupProgress,
  type BackupSuite,
} from './types';

export const MAGIC = asciiToBytes('LFMUBK01');
export const CONTAINER_VERSION = 1;
const HEADER_MAX_BYTES = 8192;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;

export const DEFAULT_LIMITS: BackupLimits = {
  maxContainerBytes: 512 * 1024 * 1024,
  maxUnpackedBytes: 512 * 1024 * 1024,
  maxItems: 20000,
};

export const DEFAULT_KDF = { t: 3, m: 32 * 1024, p: 1 } as const;

export interface ArchiveItem {
  readonly path: string;
  readonly value: unknown;
}

interface ParsedHeader {
  readonly bytes: Uint8Array;
  readonly json: {
    containerVersion: 1;
    kdf: BackupSuite['kdf'];
    cipher: BackupSuite['cipher'];
    itemCount: number;
  };
}

interface DecodedArchive {
  readonly header: ParsedHeader;
  readonly manifest: BackupManifest;
  readonly database: unknown;
  readonly media: ReadonlyMap<string, Uint8Array>;
  readonly containerSha256: string;
}

function kdfParams(kdf: Partial<Pick<BackupKdfParams, 't' | 'm' | 'p'>> | undefined, salt: Uint8Array): BackupKdfParams {
  const t = kdf?.t ?? DEFAULT_KDF.t;
  const m = kdf?.m ?? DEFAULT_KDF.m;
  const p = kdf?.p ?? DEFAULT_KDF.p;
  if (![t, m, p].every((value) => Number.isSafeInteger(value) && value > 0)) {
    throw new BackupError('VALIDATION_FAILED', 'Invalid KDF parameters');
  }
  return { id: 'argon2id', t, m, p, salt: bytesToBase64(salt) };
}

function assertKdf(kdf: BackupSuite['kdf'], limits: BackupLimits): void {
  if (kdf.id !== 'argon2id') throw new BackupError('UNSUPPORTED', 'Unsupported backup KDF');
  if (
    !Number.isSafeInteger(kdf.t) || kdf.t < 1 || kdf.t > 10 ||
    !Number.isSafeInteger(kdf.m) || kdf.m < 8 || kdf.m > 128 * 1024 ||
    !Number.isSafeInteger(kdf.p) || kdf.p < 1 || kdf.p > 8
  ) {
    throw new BackupError('INVALID_CONTAINER', 'Backup KDF parameters are out of range');
  }
  const salt = base64ToBytes(kdf.salt);
  if (salt.length !== 16) throw new BackupError('INVALID_CONTAINER', 'Backup salt has an invalid length');
  if (kdf.m * kdf.t > limits.maxUnpackedBytes / 1024) {
    throw new BackupError('INVALID_CONTAINER', 'Backup KDF work factor is too large');
  }
}

async function deriveKey(
  passphrase: string,
  kdf: BackupSuite['kdf'],
  onProgress?: (progress: BackupProgress) => void,
): Promise<Uint8Array<ArrayBuffer>> {
  onProgress?.({ stage: 'kdf', ratio: 0 });
  try {
    const key = await argon2idAsync(utf8ToBytes(passphrase), base64ToBytes(kdf.salt), {
      t: kdf.t,
      m: kdf.m,
      p: kdf.p,
      dkLen: 32,
      onProgress: (ratio) => onProgress?.({ stage: 'kdf', ratio }),
    });
    onProgress?.({ stage: 'kdf', ratio: 1 });
    return key;
  } catch {
    throw new BackupError('UNAVAILABLE', '备份无法解密或已损坏');
  }
}

function frameAad(header: Uint8Array, index: number): Uint8Array<ArrayBuffer> {
  return concatBytes(header, asciiToBytes(`:item:${index}`));
}

function encodeFrame(
  item: ArchiveItem,
  key: Uint8Array,
  header: Uint8Array,
  index: number,
  randomBytes: (count: number) => Uint8Array,
): Uint8Array<ArrayBuffer> {
  const nonce = randomBytes(NONCE_BYTES);
  if (nonce.length !== NONCE_BYTES) throw new BackupError('VALIDATION_FAILED', 'CSPRNG returned an invalid nonce');
  const plaintext = utf8ToBytes(JSON.stringify({ path: item.path, value: item.value }));
  const encrypted = gcm(key, nonce, frameAad(header, index)).encrypt(plaintext);
  return concatBytes(nonce, encrypted);
}

function decodeFrame(
  frame: Uint8Array,
  key: Uint8Array,
  header: Uint8Array,
  index: number,
): { path: string; value: unknown } {
  if (frame.length <= NONCE_BYTES + TAG_BYTES) throw new BackupError('UNAVAILABLE', '备份无法解密或已损坏');
  const nonce = frame.slice(0, NONCE_BYTES);
  const ciphertext = frame.slice(NONCE_BYTES);
  let plaintext: Uint8Array;
  try {
    plaintext = gcm(key, nonce, frameAad(header, index)).decrypt(ciphertext);
  } catch {
    throw new BackupError('UNAVAILABLE', '备份无法解密或已损坏');
  }
  let parsed: { path?: unknown; value?: unknown };
  try {
    parsed = JSON.parse(bytesToUtf8(plaintext)) as { path?: unknown; value?: unknown };
  } catch {
    throw new BackupError('UNAVAILABLE', '备份无法解密或已损坏');
  }
  if (typeof parsed.path !== 'string' || !('value' in parsed)) {
    throw new BackupError('UNAVAILABLE', '备份无法解密或已损坏');
  }
  return { path: parsed.path, value: parsed.value };
}

function buildHeader(params: BackupSuite, itemCount: number): ParsedHeader {
  const json = {
    containerVersion: 1 as const,
    kdf: params.kdf,
    cipher: params.cipher,
    itemCount,
  };
  const bytes = utf8ToBytes(JSON.stringify(json));
  if (bytes.length > HEADER_MAX_BYTES) throw new BackupError('VALIDATION_FAILED', 'Backup header is too large');
  return { bytes, json };
}

function parseHeader(container: Uint8Array, limits: BackupLimits): ParsedHeader {
  if (container.length < MAGIC.length + 2 || !container.slice(0, MAGIC.length).every((byte, index) => byte === MAGIC[index])) {
    throw new BackupError('INVALID_CONTAINER', 'Not a LifeMuseum backup');
  }
  const headerLength = readUint16(container, MAGIC.length);
  if (headerLength === 0 || headerLength > HEADER_MAX_BYTES) {
    throw new BackupError('INVALID_CONTAINER', 'Backup header length is invalid');
  }
  const start = MAGIC.length + 2;
  const end = start + headerLength;
  if (end > container.length) throw new BackupError('INVALID_CONTAINER', 'Backup header is truncated');
  const bytes = container.slice(start, end);
  let json: ParsedHeader['json'];
  try {
    json = JSON.parse(bytesToUtf8(bytes)) as ParsedHeader['json'];
  } catch {
    throw new BackupError('INVALID_CONTAINER', 'Backup header is invalid');
  }
  if (json.containerVersion !== CONTAINER_VERSION) {
    throw new BackupError('UNSUPPORTED', 'Unsupported backup version');
  }
  if (!Number.isSafeInteger(json.itemCount) || json.itemCount < 3 || json.itemCount > limits.maxItems) {
    throw new BackupError('INVALID_CONTAINER', 'Backup item count is invalid');
  }
  if (json.cipher?.id !== 'aes-256-gcm' || json.cipher.nonceBytes !== NONCE_BYTES || json.cipher.tagBytes !== TAG_BYTES) {
    throw new BackupError('UNSUPPORTED', 'Unsupported backup cipher');
  }
  assertKdf(json.kdf, limits);
  return { bytes, json };
}

function assertPath(path: string, mediaPaths: readonly string[]): void {
  if (path === 'manifest.json' || path === 'database.json' || path === 'complete.json') return;
  if (!path.startsWith('media/') || !mediaPaths.includes(path)) {
    throw new BackupError('VALIDATION_FAILED', 'Unexpected item in backup');
  }
  safeRelativePath(path);
}

export async function encodeArchive(input: {
  manifest: BackupManifest;
  database: unknown;
  media: ReadonlyMap<string, Uint8Array>;
  passphrase: string;
  randomBytes(count: number): Uint8Array;
  kdf?: Partial<Pick<BackupKdfParams, 't' | 'm' | 'p'>>;
  onProgress?(progress: BackupProgress): void;
}): Promise<{ bytes: Uint8Array<ArrayBuffer>; suite: BackupSuite }> {
  const salt = input.randomBytes(16);
  if (salt.length !== 16) throw new BackupError('VALIDATION_FAILED', 'CSPRNG returned an invalid salt');
  const params = kdfParams(input.kdf, salt);
  const suite: BackupSuite = {
    kdf: params,
    cipher: { id: 'aes-256-gcm', nonceBytes: NONCE_BYTES, tagBytes: TAG_BYTES },
  };
  const itemCount = 3 + input.media.size;
  const header = buildHeader(suite, itemCount);
  const key = await deriveKey(input.passphrase, params, input.onProgress);

  input.onProgress?.({ stage: 'encrypt', ratio: 0 });
  // Frame index is part of AAD and must match the final on-disk order:
  // manifest(0), database(1), media(2..n+1), complete(n+2).
  const databaseFrame = encodeFrame({ path: 'database.json', value: input.database }, key, header.bytes, 1, input.randomBytes);
  const mediaFrames: Uint8Array<ArrayBuffer>[] = [];
  let index = 2;
  for (const [path, bytes] of input.media) {
    const safePath = safeRelativePath(path);
    if (!safePath.startsWith('media/')) throw new BackupError('VALIDATION_FAILED', 'Invalid media path in backup');
    mediaFrames.push(encodeFrame({ path: safePath, value: bytesToBase64(bytes) }, key, header.bytes, index, input.randomBytes));
    index += 1;
    input.onProgress?.({ stage: 'encrypt', ratio: index / itemCount });
  }
  const payloadDigest = sha256Hex(concatBytes(databaseFrame, ...mediaFrames));
  const manifestFrame = encodeFrame(
    { path: 'manifest.json', value: { ...input.manifest, payloadDigest } },
    key, header.bytes, 0, input.randomBytes,
  );
  const completeFrame = encodeFrame(
    { path: 'complete.json', value: { containerVersion: CONTAINER_VERSION, framesDigest: sha256Hex(concatBytes(manifestFrame, databaseFrame, ...mediaFrames)), itemCount } },
    key, header.bytes, index, input.randomBytes,
  );
  input.onProgress?.({ stage: 'encrypt', ratio: 1 });

  const frames = [manifestFrame, databaseFrame, ...mediaFrames, completeFrame];
  const headerWithLength = concatBytes(MAGIC, uint16Bytes(header.bytes.length), header.bytes);
  const parts = [headerWithLength];
  for (const frame of frames) parts.push(uint32Bytes(frame.length), frame);
  return { bytes: concatBytes(...parts), suite };
}

export async function decodeArchive(input: {
  container: Uint8Array;
  passphrase: string;
  limits?: Partial<BackupLimits>;
  onProgress?(progress: BackupProgress): void;
}): Promise<DecodedArchive> {
  const limits = { ...DEFAULT_LIMITS, ...input.limits };
  if (input.container.length > limits.maxContainerBytes) {
    throw new BackupError('INVALID_CONTAINER', 'Backup file is too large');
  }
  const header = parseHeader(input.container, limits);
  const key = await deriveKey(input.passphrase, header.json.kdf, input.onProgress);

  input.onProgress?.({ stage: 'decrypt', ratio: 0 });
  let cursor = MAGIC.length + 2 + header.bytes.length;
  const frames: Uint8Array[] = [];
  const items = new Map<string, unknown>();
  for (let index = 0; index < header.json.itemCount; index += 1) {
    const length = readUint32(input.container, cursor);
    cursor += 4;
    if (length === 0 || cursor + length > input.container.length) {
      throw new BackupError('INVALID_CONTAINER', 'Backup frame is truncated');
    }
    const frame = input.container.slice(cursor, cursor + length);
    cursor += length;
    frames.push(frame);
    const item = decodeFrame(frame, key, header.bytes, index);
    if (items.has(item.path)) throw new BackupError('VALIDATION_FAILED', 'Duplicate backup item');
    items.set(item.path, item.value);
    input.onProgress?.({ stage: 'decrypt', ratio: (index + 1) / header.json.itemCount });
  }
  if (cursor !== input.container.length) throw new BackupError('INVALID_CONTAINER', 'Unexpected trailing bytes in backup');

  const complete = items.get('complete.json') as { framesDigest?: unknown; itemCount?: unknown } | undefined;
  if (!complete || typeof complete.framesDigest !== 'string' || complete.itemCount !== header.json.itemCount) {
    throw new BackupError('VALIDATION_FAILED', 'Backup completion marker is invalid');
  }
  if (complete.framesDigest !== sha256Hex(concatBytes(...frames.slice(0, -1)))) {
    throw new BackupError('VALIDATION_FAILED', 'Backup completion digest mismatch');
  }

  const manifest = items.get('manifest.json') as BackupManifest | undefined;
  if (!manifest || manifest.format !== 'lifemuseum-backup' || manifest.containerVersion !== CONTAINER_VERSION) {
    throw new BackupError('VALIDATION_FAILED', 'Backup manifest is invalid');
  }
  if (!Array.isArray(manifest.media) || typeof manifest.counts?.mediaBytes !== 'number') {
    throw new BackupError('VALIDATION_FAILED', 'Backup manifest is incomplete');
  }
  const mediaPaths = manifest.media.map((entry) => `media/${entry.assetId}`);
  for (const path of items.keys()) assertPath(path, mediaPaths);
  for (const path of mediaPaths) {
    if (!items.has(path)) throw new BackupError('VALIDATION_FAILED', 'Backup is missing a media item');
  }

  if (manifest.payloadDigest !== sha256Hex(concatBytes(...frames.slice(1, -1)))) {
    throw new BackupError('VALIDATION_FAILED', 'Backup payload digest mismatch');
  }

  const media = new Map<string, Uint8Array>();
  let totalBytes = 0;
  for (const entry of manifest.media) {
    const encoded = items.get(`media/${entry.assetId}`);
    if (typeof encoded !== 'string') throw new BackupError('VALIDATION_FAILED', 'Backup media payload is invalid');
    const bytes = base64ToBytes(encoded);
    if (bytes.length !== entry.byteSize || sha256Hex(bytes) !== entry.sha256) {
      throw new BackupError('VALIDATION_FAILED', 'Backup media hash mismatch');
    }
    totalBytes += bytes.length;
    if (totalBytes > limits.maxUnpackedBytes) throw new BackupError('INVALID_CONTAINER', 'Backup expands beyond the safe limit');
    media.set(safeRelativePath(entry.relativePath), bytes);
  }
  if (totalBytes !== manifest.counts.mediaBytes) {
    throw new BackupError('VALIDATION_FAILED', 'Backup media byte count mismatch');
  }

  return {
    header,
    manifest,
    database: items.get('database.json'),
    media,
    containerSha256: sha256Hex(input.container),
  };
}

export function kdfDescription(suite: BackupSuite): string {
  return `${suite.kdf.id}:t${suite.kdf.t}:m${suite.kdf.m}:p${suite.kdf.p}:${suite.cipher.id}`;
}
