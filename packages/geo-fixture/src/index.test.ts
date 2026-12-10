import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { GEO_FIXTURE, findGeoFixture, searchGeoFixture } from './index';

test('geo fixture has a unique stable id for every unit', () => {
  const ids = GEO_FIXTURE.map((unit) => unit.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(findGeoFixture('geo:cn-bj-city'));
});

test('geo fixture uses compliant names for Chinese regions', () => {
  const names = GEO_FIXTURE.map((unit) => unit.name);
  assert.ok(names.includes('中国香港'));
  assert.ok(names.includes('中国台湾'));
  assert.equal(names.includes('台湾'), false);
});

test('geo fixture search covers Chinese names and pinyin aliases', () => {
  assert.equal(searchGeoFixture('成都')[0]?.id, 'geo:cn-sc-cd');
  assert.equal(searchGeoFixture('chengdu')[0]?.id, 'geo:cn-sc-cd');
  assert.equal(searchGeoFixture('不存在').length, 0);
});

test('fixture coordinates stay in valid GCJ-02 display ranges', () => {
  for (const unit of GEO_FIXTURE) {
    if (!unit.coordinates) continue;
    assert.ok(unit.coordinates.lat >= 18 && unit.coordinates.lat <= 54);
    assert.ok(unit.coordinates.lng >= 73 && unit.coordinates.lng <= 135);
  }
});
