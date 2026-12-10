import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { URL } from 'node:url';

const load = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));

test('film fixture covers the VS-01 search and edge-case matrix', async () => {
  const films = await load('../fixtures/catalog/movies.json');
  assert.equal(films.length, 30);
  assert.equal(new Set(films.map((film) => film.id)).size, 30);

  for (const film of films) {
    assert.equal(film.source, 'synthetic');
    assert.ok(film.id.startsWith('fixture:'));
    assert.ok(film.title.length >= 1);
    assert.equal(Object.hasOwn(film, 'coverUrl'), false);
    assert.ok(['movie', 'series', 'anime', 'variety', 'documentary', 'short_drama'].includes(film.kind));
  }

  const fixed = films.find((film) => film.id === 'fixture:movie-001');
  assert.equal(fixed?.title, '海边的放映机');
  assert.equal(fixed?.year, 2024);
  assert.equal(fixed?.kind, 'movie');

  const sameTitle = films.filter((film) => film.title === '海边的放映机');
  assert.equal(sameTitle.length, 2);
  assert.notEqual(sameTitle[0]?.year, sameTitle[1]?.year);

  assert.ok(
    films.some((film) => [...film.title].some((character) => character.codePointAt(0) > 127)),
    'emoji/CJK title missing',
  );
  assert.ok(films.some((film) => film.title.length > 30), 'long title missing');
  assert.ok(films.some((film) => film.year === null), 'missing year case needed');
  assert.ok(new Set(films.map((film) => film.kind)).size === 6, 'all six work types must be present');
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
