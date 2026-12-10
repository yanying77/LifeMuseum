import type { MediaFilePort, MediaKind, StagedMedia } from '@lifemuseum/contracts';

export const MEDIA_DB_NAME = 'lifemuseum-media-files';
const STORE = 'files';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(MEDIA_DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Media storage could not be opened'));
  });
}

async function put(key: string, value: Blob): Promise<void> {
  const db = await openMediaDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).put(value, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Media write failed'));
    });
  } finally {
    db.close();
  }
}

async function remove(key: string): Promise<void> {
  const db = await openMediaDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Media delete failed'));
    });
  } finally {
    db.close();
  }
}

async function toHex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function kindOf(mimeType: string): MediaKind {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  return 'document';
}

/**
 * Media bytes live in a dedicated IndexedDB store, separate from the PGlite
 * database. The database only keeps the relative path and SHA-256.
 */
export const webMediaFiles: MediaFilePort<File> = {
  async stage(source) {
    const bytes = await source.arrayBuffer();
    const token = `stage:${crypto.randomUUID()}`;
    const blob = new Blob([bytes], { type: source.type || 'application/octet-stream' });
    await put(token, blob);
    const media: StagedMedia = {
      token,
      kind: kindOf(source.type),
      mimeType: source.type || 'application/octet-stream',
      byteSize: source.size,
      sha256: await toHex(bytes),
    };
    return media;
  },
  async commit(staged, relativePath) {
    const db = await openMediaDb();
    try {
      const blob = await new Promise<Blob | undefined>((resolve, reject) => {
        const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(staged.token);
        request.onsuccess = () => resolve(request.result as Blob | undefined);
        request.onerror = () => reject(request.error ?? new Error('Staged media missing'));
      });
      if (!blob) throw new Error('Staged media missing');
      db.close();
      await put(relativePath, blob);
      await remove(staged.token);
    } catch (error) {
      db.close();
      throw error;
    }
  },
  async discard(staged) {
    await remove(staged.token);
  },
  async removeCommitted(relativePath) {
    await remove(relativePath);
  },
};

export async function readMediaBlob(relativePath: string): Promise<Blob | null> {
  const db = await openMediaDb();
  try {
    return await new Promise<Blob | null>((resolve, reject) => {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(relativePath);
      request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null);
      request.onerror = () => reject(request.error ?? new Error('Media read failed'));
    });
  } finally {
    db.close();
  }
}

/** Backup adapter: committed media bytes stay in the same object store. */
export async function readMediaBytes(relativePath: string): Promise<Uint8Array | null> {
  const blob = await readMediaBlob(relativePath);
  if (!blob) return null;
  return new Uint8Array(await blob.arrayBuffer());
}

export async function writeMediaBytes(relativePath: string, bytes: Uint8Array): Promise<void> {
  await put(relativePath, new Blob([Uint8Array.from(bytes)]));
}

export async function removeMediaKey(relativePath: string): Promise<void> {
  await remove(relativePath);
}
