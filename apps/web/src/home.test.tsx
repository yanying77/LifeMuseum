import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import Page from '../app/page.js';

test('museum bootstrap page exposes a clear main landmark and cinema entrance', () => {
  const html = renderToStaticMarkup(createElement(Page));
  assert.match(html, /<main/);
  assert.match(html, /人生博物馆/);
  assert.match(html, /href="\/cinema"/);
  assert.match(html, /<nav[^>]+aria-label="主导航"/);
});
