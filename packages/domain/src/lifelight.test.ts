import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  LIFELIGHT_CATALOG,
  LIFELIGHT_CATEGORIES,
  computeLifeLight,
  createActivity,
  createActivityRecord,
  createActivityRelation,
} from './lifelight';

test('LifeLight curated catalog covers sports, talent and learning with valid categories', () => {
  const categoryCodes = new Set(LIFELIGHT_CATEGORIES.map((category) => category.code));
  const ids = new Set<string>();
  for (const preset of LIFELIGHT_CATALOG) {
    assert.ok(categoryCodes.has(preset.categoryCode), `Unknown category ${preset.categoryCode}`);
    assert.ok(!ids.has(preset.id), `Duplicate preset id ${preset.id}`);
    ids.add(preset.id);
    const validated = createActivity({
      id: preset.id,
      hallCode: preset.hallCode,
      categoryCode: preset.categoryCode,
      name: preset.name,
      iconKey: preset.iconKey,
      sourceType: 'system',
      ownerProfileId: null,
    });
    assert.equal(validated.name, preset.name);
  }
});

test('computeLifeLight grows historicalPresence logarithmically and preserves it on pause/past', () => {
  const now = Date.parse('2026-10-20T08:00:00Z');
  const unlit = computeLifeLight(null, [], now);
  assert.equal(unlit.level, 'unlit');
  assert.equal(unlit.historicalPresence, 0);
  assert.equal(unlit.currentVitality, 0);

  const spark = computeLifeLight({ relationState: 'interested' }, [], now);
  assert.equal(spark.level, 'spark');
  assert.equal(spark.historicalPresence, 0);
  assert.ok(spark.currentVitality > 0);

  const records = [
    { occurredAt: now - 1 * 86_400_000 },
    { occurredAt: now - 5 * 86_400_000 },
    { occurredAt: now - 10 * 86_400_000 },
    { occurredAt: now - 18 * 86_400_000 },
  ];
  const active = computeLifeLight({ relationState: 'active' }, records, now);
  const paused = computeLifeLight({ relationState: 'paused' }, records, now);
  const past = computeLifeLight({ relationState: 'past' }, records, now);

  assert.equal(active.level, 'radiant');
  assert.equal(paused.historicalPresence, active.historicalPresence);
  assert.equal(past.historicalPresence, active.historicalPresence);
  assert.ok(active.currentVitality > paused.currentVitality);
  assert.ok(paused.currentVitality > past.currentVitality);
  assert.ok(past.currentVitality > 0);
});

test('LifeLight validation rejects invalid relation dates and out-of-range durations', () => {
  assert.throws(
    () =>
      createActivityRelation({
        id: 'r1',
        museumId: 'm1',
        activityId: 'a1',
        relationState: 'active',
        startedOn: '2026-10-10',
        endedOn: '2026-10-01',
        note: null,
      }),
    /早于/,
  );
  assert.throws(
    () =>
      createActivityRecord({
        id: 'rec1',
        relationId: 'r1',
        memoryId: 'mem1',
        occurredAt: Date.now(),
        timezoneId: 'Asia/Shanghai',
        note: null,
        metrics: { durationMinutes: 2000 },
      }),
    /1440/,
  );
});
