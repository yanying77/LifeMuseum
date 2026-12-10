/**
 * UUIDv7: time-ordered identifiers, so inserts stay index-friendly and a
 * timeline can be reconstructed from IDs alone. Uniqueness still comes from the
 * platform CSPRNG; the caller supplies it so no package ships its own RNG.
 */
export type RandomFill = (bytes: Uint8Array) => void;

export function createUuidV7(now: number, fillRandom: RandomFill): string {
  if (!Number.isSafeInteger(now) || now < 0) throw new RangeError('UUIDv7 timestamp must be a non-negative integer');
  const bytes = new Uint8Array(16);
  fillRandom(bytes);

  // 48-bit big-endian millisecond timestamp.
  bytes[0] = (now / 2 ** 40) & 0xff;
  bytes[1] = (now / 2 ** 32) & 0xff;
  bytes[2] = (now / 2 ** 24) & 0xff;
  bytes[3] = (now / 2 ** 16) & 0xff;
  bytes[4] = (now / 2 ** 8) & 0xff;
  bytes[5] = now & 0xff;
  bytes[6] = 0x70 | (bytes[6]! & 0x0f); // version 7
  bytes[8] = 0x80 | (bytes[8]! & 0x3f); // RFC 4122 variant

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
