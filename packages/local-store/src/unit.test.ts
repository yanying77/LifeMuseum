import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { toPostgresPlaceholders } from './driver';
import { createUuidV7 } from './uuid';

test('rewrites positional placeholders for Postgres without touching literals', () => {
  assert.equal(
    toPostgresPlaceholders("SELECT * FROM t WHERE a = ? AND b = ? AND c = 'why?'"),
    "SELECT * FROM t WHERE a = $1 AND b = $2 AND c = 'why?'",
  );
});

test('a question mark inside a quoted literal is left alone', () => {
  assert.equal(toPostgresPlaceholders("SELECT '?' AS marker, ? AS value"), "SELECT '?' AS marker, $1 AS value");
});

test('UUIDv7 is time-ordered, versioned and variant-correct', () => {
  const fill = (bytes: Uint8Array) => bytes.fill(0xab);
  const early = createUuidV7(1_700_000_000_000, fill);
  const later = createUuidV7(1_700_000_001_000, fill);

  assert.match(early, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.ok(early < later, 'later timestamps must sort after earlier ones');
  assert.equal(early.length, 36);
});

test('a negative timestamp is rejected instead of producing a broken id', () => {
  assert.throws(() => createUuidV7(-1, (bytes) => bytes.fill(0)), /non-negative/);
});
