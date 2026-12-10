import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  base64ByteLength,
  mediaRelativePathParts,
  stagingFileName,
  stripBase64DataUrl,
} from './mobile-media-paths.js';

test('strips a data URL prefix without touching raw base64', () => {
  assert.equal(stripBase64DataUrl('data:image/jpeg;base64,YWJj'), 'YWJj');
  assert.equal(stripBase64DataUrl('YWJj'), 'YWJj');
});

test('computes exact decoded byte length including padding', () => {
  assert.equal(base64ByteLength('YWJj'), 3);
  assert.equal(base64ByteLength('YWI='), 2);
  assert.equal(base64ByteLength('YQ=='), 1);
  assert.equal(base64ByteLength('data:image/jpeg;base64,YWI='), 2);
  assert.throws(() => base64ByteLength('YWJj!'), /Invalid base64/);
  assert.throws(() => base64ByteLength('YWJ'), /length/);
});

test('accepts repository-relative paths and rejects traversal', () => {
  assert.deepEqual(
    mediaRelativePathParts('media/9f2c-1/work.jpg'),
    ['media', '9f2c-1', 'work.jpg'],
  );
  for (const unsafe of ['', '/media/a.jpg', '../a.jpg', 'media/../a.jpg', 'media\\a.jpg', 'media//a.jpg']) {
    assert.throws(() => mediaRelativePathParts(unsafe), /Unsafe media relative path/);
  }
});

test('staging tokens stay inside the staging directory', () => {
  assert.equal(stagingFileName('stage-123'), 'stage-123.bin');
  assert.throws(() => stagingFileName('../../escape'), /Unsafe staging token/);
});
