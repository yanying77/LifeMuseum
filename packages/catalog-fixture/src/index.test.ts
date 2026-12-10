import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { join } from 'node:path';
import { FIXTURE_MOVIES } from './generated/movies';
import { FixtureCatalogProvider } from './index';

test('generated fixture module matches the reviewed JSON source', () => {
  const source = JSON.parse(
    readFileSync(join(import.meta.dirname, '../../../fixtures/catalog/movies.json'), 'utf8'),
  );
  assert.deepEqual(FIXTURE_MOVIES, source);
});

test('fixed acceptance entry is searchable with a stable internal id', async () => {
  const provider = new FixtureCatalogProvider();
  const page = await provider.search({ query: '海边', limit: 12 });
  assert.equal(page.items.length, 2);
  const first = page.items[0]!;
  assert.equal(first.id, 'fixture:movie-001');
  assert.equal(first.title, '海边的放映机');
  assert.equal(first.releaseYear, 2024);
  assert.equal(first.source, 'fixture');
  assert.equal(first.providerNamespace, 'fixture');
  assert.equal(first.providerExternalId, 'movie-001');
  assert.equal(page.nextOffset, null);
});

test('empty query returns nothing and the error path is observable', async () => {
  const provider = new FixtureCatalogProvider();
  assert.deepEqual(await provider.search({ query: '   ' }), { items: [], nextOffset: null });
  await assert.rejects(() => provider.search({ query: '模拟错误' }), /temporarily unavailable/);
});

test('pagination keeps results ordered and never mutates fixture data', async () => {
  const provider = new FixtureCatalogProvider();
  const first = await provider.search({ query: '', limit: 5 });
  assert.equal(first.items.length, 0);

  const all = await provider.search({ query: 'fixture:', limit: 50 });
  const pageOne = await provider.search({ query: 'fixture:', offset: 0, limit: 10 });
  const pageTwo = await provider.search({ query: 'fixture:', offset: 10, limit: 10 });
  assert.equal(all.items.length, 30);
  assert.equal(pageOne.items.length, 10);
  assert.equal(pageTwo.items.length, 10);
  assert.notEqual(pageOne.items[0]?.id, pageTwo.items[0]?.id);
  assert.equal(FIXTURE_MOVIES.length, 30);
});

test('an aborted search rejects with AbortError', async () => {
  const provider = new FixtureCatalogProvider(FIXTURE_MOVIES, 200);
  const controller = new AbortController();
  const pending = provider.search({ query: '海边', signal: controller.signal });
  controller.abort();
  await assert.rejects(() => pending, (error: unknown) =>
    error instanceof Error && error.name === 'AbortError',
  );
});
