import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ObjectsHallPage from '../app/objects/page';
import EventsHallPage from '../app/events/page';
import WishesHallPage from '../app/wishes/page';
import { OBJECTS_LIBRARY } from './museum/objects-library';
import { EVENTS_LIBRARY } from './museum/events-library';
import { WISHES_LIBRARY } from './museum/wishes-library';
import { MuseumProvider } from './museum/museum-provider';

test('Objects, Events and Wishes built-in libraries provide rich curated catalogs', () => {
  assert.ok(OBJECTS_LIBRARY.length >= 45, `Expected 45+ objects, got ${OBJECTS_LIBRARY.length}`);
  assert.ok(OBJECTS_LIBRARY.some((o) => o.hallCode === 'fashion'));
  assert.ok(OBJECTS_LIBRARY.some((o) => o.hallCode === 'collection'));
  assert.ok(OBJECTS_LIBRARY.some((o) => o.hallCode === 'technology'));
  assert.ok(EVENTS_LIBRARY.length >= 28, `Expected 28+ events, got ${EVENTS_LIBRARY.length}`);
  assert.ok(WISHES_LIBRARY.length >= 24, `Expected 24+ wishes, got ${WISHES_LIBRARY.length}`);
});

test('Objects, Events and Wishes pages render inside shared HallShell without fabricated records on first paint', () => {
  for (const [label, Component] of [
    ['objects', ObjectsHallPage],
    ['events', EventsHallPage],
    ['wishes', WishesHallPage],
  ] as const) {
    const html = renderToStaticMarkup(createElement(MuseumProvider, null, createElement(Component)));
    assert.match(html, /class="hall-stage"/, `${label} should render inside HallShell`);
    assert.ok(!html.includes('已收录 1 件'), `${label} must not fabricate user counts before load`);
  }
});
