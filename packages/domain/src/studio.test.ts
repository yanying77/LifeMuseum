import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { isStudioHallCode, normalizeStudioMetadata } from './studio';

test('isStudioHallCode only accepts photography and art halls', () => {
  assert.equal(isStudioHallCode('photography'), true);
  assert.equal(isStudioHallCode('art'), true);
  assert.equal(isStudioHallCode('cinema'), false);
  assert.equal(isStudioHallCode('life'), false);
});

test('normalizeStudioMetadata provides sensible defaults and clamps long fields', () => {
  const photo = normalizeStudioMetadata('photography', {});
  assert.equal(photo.kind, 'studio_work');
  assert.equal(photo.theme, '日常光影');
  assert.equal(photo.style, '自然色');
  assert.equal(photo.frameStyle, 'ivory_mat');
  assert.equal(photo.featured, false);

  const art = normalizeStudioMetadata('art', {
    theme: '  水彩  ',
    style: '东方美学',
    series: '  江南速写集  ',
    gearOrMedium: '300g棉浆水彩纸 · 26×36cm',
    frameStyle: 'film_border',
    featured: true,
  });
  assert.equal(art.theme, '水彩');
  assert.equal(art.series, '江南速写集');
  assert.equal(art.frameStyle, 'film_border');
  assert.equal(art.featured, true);
});
