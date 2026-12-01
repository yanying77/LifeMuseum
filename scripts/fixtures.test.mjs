import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { URL } from 'node:url';

const load = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));

test('film fixture has 30 distinct synthetic titles and no external assets', async () => {
  const films = await load('../fixtures/catalog/movies.json');
  assert.equal(films.length, 30);
  assert.equal(new Set(films.map((film) => film.id)).size, 30);
  assert.equal(new Set(films.map((film) => film.title)).size, 30);
  for (const film of films) {
    assert.equal(film.source, 'synthetic');
    assert.equal(film.kind, 'movie');
    assert.ok(film.title.startsWith('测试影片 '));
    assert.equal(Object.hasOwn(film, 'coverUrl'), false);
  }
});

test('geography fixture has valid nesting and closed synthetic polygons', async () => {
  const map = await load('../fixtures/geo/mock-world.geojson');
  assert.equal(map.type, 'FeatureCollection');
  const ids = new Set(map.features.map((feature) => feature.properties.id));
  for (const feature of map.features) {
    assert.equal(feature.properties.source, 'synthetic');
    assert.equal(feature.geometry.type, 'Polygon');
    const ring = feature.geometry.coordinates[0];
    assert.ok(ring.length >= 4);
    assert.deepEqual(ring[0], ring.at(-1));
    assert.ok(feature.properties.parentId === null || ids.has(feature.properties.parentId));
  }
  assert.deepEqual(map.features.map((feature) => feature.properties.level), ['country', 'province', 'city', 'country']);
});
