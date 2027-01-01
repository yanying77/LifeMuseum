import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import TimelinePage from '../app/timeline/page.js';
import { MuseumProvider } from '../src/museum/museum-provider.js';

test('timeline page renders shared hall shell without fabricating records before local load', () => {
  const html = renderToStaticMarkup(
    createElement(MuseumProvider, null, createElement(TimelinePage)),
  );
  assert.match(html, /时间线/);
  assert.match(html, /正在打开本地记录/);
  assert.doesNotMatch(html, /移入垃圾箱/);
});
