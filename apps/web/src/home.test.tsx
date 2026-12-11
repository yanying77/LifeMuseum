import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import Page from '../app/page.js';
import { MuseumProvider } from '../src/museum/museum-provider.js';

test('the hall itself is the home page and contains no legacy text page', () => {
  const html = renderToStaticMarkup(
    createElement(MuseumProvider, null, createElement(Page)),
  );
  assert.match(html, /<main[^>]+class="exhibition"/);
  assert.match(html, /人生博物馆/);
  assert.match(html, /正在打开展馆/);
  assert.doesNotMatch(html, /原版界面/);
  assert.doesNotMatch(html, /PHASE 00/);
  assert.doesNotMatch(html, /A COLLECTION IN PROGRESS/);
});

test('the first paint never claims a museum exists before local data is read', () => {
  const html = renderToStaticMarkup(
    createElement(MuseumProvider, null, createElement(Page)),
  );
  assert.doesNotMatch(html, /已开放/);
  assert.doesNotMatch(html, /进入展馆/);
  assert.doesNotMatch(html, /全部展厅/);
});
