import { sha256 } from '@noble/hashes/sha2.js';
import { BackupError } from './types';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Int16Array(256).fill(-1);
for (let index = 0; index < ALPHABET.length; index += 1) {
  LOOKUP[ALPHABET.charCodeAt(index)] = index;
}

export function utf8ToBytes(value: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(value);
}

export function bytesToUtf8(value: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(value);
}

export function asciiToBytes(value: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(value.length);
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code > 0x7f) throw new BackupError('VALIDATION_FAILED', 'Expected an ASCII header value');
    bytes[index] = code;
  }
  return bytes;
}

export function bytesToBase64(value: Uint8Array): string {
  let result = '';
  for (let index = 0; index < value.length; index += 3) {
    const first = value[index] ?? 0;
    const second = value[index + 1];
    const third = value[index + 2];
    result += ALPHABET[first >> 2];
    result += ALPHABET[((first & 0x03) << 4) | ((second ?? 0) >> 4)];
    result += second === undefined ? '=' : ALPHABET[((second & 0x0f) << 2) | ((third ?? 0) >> 6)];
    result += third === undefined ? '=' : ALPHABET[third & 0x3f];
  }
  return result;
}

export function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const cleaned = value.replace(/^data:[^,]*;base64,/i, '').replace(/\s+/g, '');
  if (cleaned.length % 4 !== 0) throw new BackupError('VALIDATION_FAILED', 'Invalid base64 value');
  const padding = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  const bytes = new Uint8Array((cleaned.length / 4) * 3 - padding);
  let output = 0;
  for (let index = 0; index < cleaned.length; index += 4) {
    const a = LOOKUP[cleaned.charCodeAt(index)] ?? -1;
    const b = LOOKUP[cleaned.charCodeAt(index + 1)] ?? -1;
    const c = cleaned.charCodeAt(index + 2);
    const d = cleaned.charCodeAt(index + 3);
    const third = c === 61 ? -1 : (LOOKUP[c] ?? -1);
    const fourth = d === 61 ? -1 : (LOOKUP[d] ?? -1);
    if (a < 0 || b < 0 || (third < 0 && c !== 61) || (fourth < 0 && d !== 61)) {
      throw new BackupError('VALIDATION_FAILED', 'Invalid base64 value');
    }
    if (output < bytes.length) bytes[output++] = (a << 2) | (b >> 4);
    if (third >= 0 && output < bytes.length) bytes[output++] = ((b & 0x0f) << 4) | (third >> 2);
    if (fourth >= 0 && output < bytes.length) bytes[output++] = ((third & 0x03) << 6) | fourth;
  }
  return bytes;
}

export function concatBytes(...parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

export function sha256Hex(bytes: Uint8Array): string {
  return Array.from(sha256(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function uint32Bytes(value: number): Uint8Array<ArrayBuffer> {
  if (!Number.isSafeInteger(value) || value < 0 || value > 0xffffffff) {
    throw new BackupError('VALIDATION_FAILED', 'Container length is out of range');
  }
  return new Uint8Array([(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]);
}

export function readUint32(bytes: Uint8Array, offset: number): number {
  const a = bytes[offset];
  const b = bytes[offset + 1];
  const c = bytes[offset + 2];
  const d = bytes[offset + 3];
  if (a === undefined || b === undefined || c === undefined || d === undefined) {
    throw new BackupError('INVALID_CONTAINER', 'Container frame is truncated');
  }
  return ((a << 24) | (b << 16) | (c << 8) | d) >>> 0;
}

export function uint16Bytes(value: number): Uint8Array<ArrayBuffer> {
  if (!Number.isSafeInteger(value) || value < 0 || value > 0xffff) {
    throw new BackupError('VALIDATION_FAILED', 'Header length is out of range');
  }
  return new Uint8Array([(value >>> 8) & 0xff, value & 0xff]);
}

export function readUint16(bytes: Uint8Array, offset: number): number {
  const a = bytes[offset];
  const b = bytes[offset + 1];
  if (a === undefined || b === undefined) {
    throw new BackupError('INVALID_CONTAINER', 'Container header is truncated');
  }
  return (a << 8) | b;
}
