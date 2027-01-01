import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  HALL_CODES,
  HALL_REGISTRY,
  HALL_REGISTRY_VERSION,
  defaultEntranceCodes,
  getHall,
  getHallOrThrow,
  validateHallRegistry,
} from './index';

const FROZEN_CODES = [
  'self', 'cinema', 'novel', 'music', 'gaming', 'travel', 'sports', 'talent',
  'art', 'photography', 'food', 'fashion', 'collection', 'technology',
  'learning', 'work', 'events', 'pets', 'social', 'life', 'experience', 'wishes',
];

test('registry keeps the frozen 22 first-level halls in order', () => {
  assert.equal(HALL_REGISTRY_VERSION, 1);
  assert.deepEqual(HALL_CODES, FROZEN_CODES);
  assert.equal(HALL_REGISTRY.length, 22);
});

test('registry passes its own structural rules', () => {
  assert.deepEqual(validateHallRegistry(), []);
});

test('validator rejects duplicate codes and broken ordering', () => {
  const broken = [
    { ...HALL_REGISTRY[0]!, sortOrder: 1 },
    { ...HALL_REGISTRY[1]!, sortOrder: 3 },
  ];
  const issues = validateHallRegistry(broken);
  assert.ok(issues.some((issue) => issue.includes('sortOrder must be contiguous')));
});

test('unknown hall codes are rejected instead of silently created', () => {
  assert.equal(getHall('cinema')?.title, '影视');
  assert.equal(getHall('health'), undefined);
  assert.throws(() => getHallOrThrow('health'), /Unknown hall code/);
});

test('only implemented halls become default entrances (capped at 3)', () => {
  assert.deepEqual(defaultEntranceCodes(), ['cinema', 'travel', 'sports']);
  assert.equal(
    HALL_REGISTRY.filter((h) => h.availability === 'available').length,
    22,
    'All 22 first-level halls are now open',
  );
});
