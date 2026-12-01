import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createMuseum } from './index.js';

test('creates a local private Museum without requiring a network account', () => {
  const museum = createMuseum({
    id: '01999a01-72ab-7f11-8ba8-4db8b7850191',
    profileId: '01999a01-72ab-7f11-8ba8-4db8b7850192',
    name: '我的人生博物馆',
  });
  assert.equal(museum.visibility, 'private');
  assert.equal(museum.name, '我的人生博物馆');
});

test('rejects an empty museum name before any repository write', () => {
  assert.throws(
    () => createMuseum({ id: 'one', profileId: 'two', name: '   ' }),
    /name/i,
  );
});
