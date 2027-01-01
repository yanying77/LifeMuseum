import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  CINEMA_LIBRARY,
  filterCinemaLibrary,
  findCinemaLibraryEntry,
} from './museum/cinema-library.js';
import { ATLAS_META_MAP, WORLD_ATLAS_UNITS } from './museum/world-atlas.js';
import { latLngToVector3 } from './museum/travel-globe-engine.js';

test('built-in Cinema resource library has 120+ rich works spanning all 6 categories', () => {
  assert.ok(CINEMA_LIBRARY.length >= 120, `Expected >= 120 works, got ${CINEMA_LIBRARY.length}`);
  const types = new Set(CINEMA_LIBRARY.map((item) => item.workType));
  for (const required of ['movie', 'series', 'anime', 'variety', 'documentary', 'short_drama'] as const) {
    assert.ok(types.has(required), `Missing category ${required}`);
  }
  const sciFi = filterCinemaLibrary({ workType: 'movie', genre: '科幻' });
  assert.ok(sciFi.length >= 5);
  assert.equal(findCinemaLibraryEntry(null, '星际穿越')?.director, '克里斯托弗·诺兰');
});

test('World Atlas includes original GEO_FIXTURE plus 60+ global destinations with valid coordinates', () => {
  assert.ok(WORLD_ATLAS_UNITS.length >= 75, `Expected >= 75 geo units, got ${WORLD_ATLAS_UNITS.length}`);
  assert.ok(WORLD_ATLAS_UNITS.some((u) => u.id === 'geo:cn-zj-hz'));
  assert.ok(WORLD_ATLAS_UNITS.some((u) => u.id === 'geo:jp-kyoto'));
  assert.ok(WORLD_ATLAS_UNITS.some((u) => u.id === 'geo:is-reykjavik'));
  assert.ok(ATLAS_META_MAP.size >= 60);

  const sh = latLngToVector3(31.23, 121.47, 2.35);
  assert.ok(Math.abs(sh.length() - 2.35) < 0.001);
});
