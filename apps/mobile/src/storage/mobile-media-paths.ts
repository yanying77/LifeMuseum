/**
 * Pure helpers for Mobile media paths. Kept free of native imports so the
 * safety rules can be tested in Node without an Expo runtime.
 */

const DATA_URL_PREFIX = /^data:[^,]*;base64,/i;

export function stripBase64DataUrl(value: string): string {
  return value.replace(DATA_URL_PREFIX, '');
}

export function base64ByteLength(value: string): number {
  const encoded = stripBase64DataUrl(value.trim());
  if (!encoded) return 0;
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) {
    throw new Error('Invalid base64 media payload');
  }
  if (encoded.length % 4 !== 0) throw new Error('Invalid base64 media payload length');
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
  return (encoded.length / 4) * 3 - padding;
}

/** Reject traversal, absolute paths, Windows separators and empty segments. */
export function mediaRelativePathParts(relativePath: string): readonly string[] {
  if (!relativePath || relativePath.startsWith('/') || relativePath.includes('\\')) {
    throw new Error('Unsafe media relative path');
  }
  const parts = relativePath.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) {
    throw new Error('Unsafe media relative path');
  }
  if (parts.some((part) => !/^[A-Za-z0-9._-]+$/.test(part))) {
    throw new Error('Unsafe media relative path');
  }
  return parts;
}

export function stagingFileName(token: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(token)) throw new Error('Unsafe staging token');
  return `${token}.bin`;
}
