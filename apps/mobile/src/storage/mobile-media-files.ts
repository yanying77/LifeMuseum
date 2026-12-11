import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import type { MediaFilePort, StagedMedia } from '@lifemuseum/contracts';
import { createMobileId } from './museum-store';
import {
  base64ByteLength,
  mediaRelativePathParts,
  stagingFileName,
  stripBase64DataUrl,
} from './mobile-media-paths';

/**
 * The picker returns a compressed base64 payload. Staging it in the app's
 * cache avoids depending on content:// URIs surviving a permission change.
 * Committed bytes live under the app document directory; the SQL database
 * only keeps the relative path and SHA-256.
 */
export interface MobileImageSource {
  readonly base64: string;
  readonly mimeType: string;
}

const stagingDirectory = new Directory(Paths.cache, 'lifemuseum-media', 'staging');
const committedDirectory = new Directory(Paths.document, 'lifemuseum-media');

function ensureDirectory(directory: Directory): void {
  if (directory.exists) return;
  directory.create({ intermediates: true, idempotent: true });
}

function stagedFileFor(token: string): File {
  return new File(stagingDirectory, stagingFileName(token));
}

function fileNameFrom(parts: readonly string[]): string {
  const name = parts[parts.length - 1];
  if (!name) throw new Error('Unsafe media relative path');
  return name;
}

export function resolveCommittedFile(relativePath: string): File | null {
  const parts = mediaRelativePathParts(relativePath);
  let directory = committedDirectory;
  for (const part of parts.slice(0, -1)) {
    directory = new Directory(directory, part);
  }
  const file = new File(directory, fileNameFrom(parts));
  return file.exists ? file : null;
}

function resolveWritableFile(relativePath: string): File {
  const parts = mediaRelativePathParts(relativePath);
  let directory = committedDirectory;
  ensureDirectory(directory);
  for (const part of parts.slice(0, -1)) {
    directory = new Directory(directory, part);
    ensureDirectory(directory);
  }
  return new File(directory, fileNameFrom(parts));
}

/** Backup adapter: read committed bytes from the same document directory. */
export async function readBackupMediaBytes(relativePath: string): Promise<Uint8Array | null> {
  const file = resolveCommittedFile(relativePath);
  return file ? await file.bytes() : null;
}

export async function writeBackupMediaBytes(relativePath: string, bytes: Uint8Array): Promise<void> {
  const file = resolveWritableFile(relativePath);
  file.create({ intermediates: true, overwrite: true });
  file.write(bytes);
}

export async function removeBackupMediaFile(relativePath: string): Promise<void> {
  const file = resolveCommittedFile(relativePath);
  if (file) file.delete();
}

export const mobileMediaFiles: MediaFilePort<MobileImageSource> = {
  async stage(source) {
    const encoded = stripBase64DataUrl(source.base64.trim());
    const byteSize = base64ByteLength(encoded);
    if (byteSize <= 0) throw new Error('Selected image is empty');
    const mimeType = source.mimeType || 'image/jpeg';
    if (!mimeType.startsWith('image/')) throw new Error('Only image media is supported in this release');

    const token = createMobileId();
    ensureDirectory(stagingDirectory);
    const staged = stagedFileFor(token);
    staged.create({ intermediates: true, overwrite: true });
    staged.write(encoded, { encoding: 'base64' });

    // Hash committed binary bytes, not their base64 text: backups verify byte-for-byte.
    const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, Uint8Array.from(await staged.bytes()));
    const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');

    const media: StagedMedia = {
      token,
      kind: 'image',
      mimeType,
      byteSize,
      sha256: sha256.toLowerCase(),
    };
    return media;
  },

  async commit(staged, relativePath) {
    const parts = mediaRelativePathParts(relativePath);
    let directory = committedDirectory;
    ensureDirectory(directory);
    for (const part of parts.slice(0, -1)) {
      directory = new Directory(directory, part);
      ensureDirectory(directory);
    }
    const source = stagedFileFor(staged.token);
    if (!source.exists) throw new Error('Staged image is missing');
    const destination = new File(directory, fileNameFrom(parts));
    await source.move(destination, { overwrite: true });
  },

  async discard(staged) {
    const file = stagedFileFor(staged.token);
    if (file.exists) file.delete();
  },

  async removeCommitted(relativePath) {
    const file = resolveCommittedFile(relativePath);
    if (file) file.delete();
  },
};
