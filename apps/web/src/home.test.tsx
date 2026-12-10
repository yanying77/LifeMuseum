import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import Page from '../app/page.js';
import { MuseumProvider } from '../src/museum/museum-provider.js';

test('museum bootstrap page exposes a clear main landmark and open hall entrances', () => {
  const html = renderToStaticMarkup(
    createElement(MuseumProvider, null, createElement(Page)),
  );
  assert.match(html, /<main/);
  assert.match(html, /人生博物馆/);
  assert.match(html, /href="\/cinema"/);
  assert.match(html, /href="\/travel"/);
  assert.match(html, /<nav[^>]+aria-label="主导航"/);
});

test('the first paint never claims a museum exists before local data is read', () => {
  const html = renderToStaticMarkup(
    createElement(MuseumProvider, null, createElement(Page)),
  );
  assert.match(html, /正在打开你的博物馆/);
  assert.doesNotMatch(html, /已开放/);
});
