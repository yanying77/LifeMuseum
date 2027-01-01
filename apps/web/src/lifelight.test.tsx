import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Page from '../app/lifelight/page.js';
import { MuseumProvider } from './museum/museum-provider.js';
import { buildLifeLightExhibits } from './museum/exhibition-model.js';
import { computeLifeLight } from '@lifemuseum/domain';

test('LifeLight page renders inside shared HallShell without fabricated lit states on first paint', () => {
  const html = renderToStaticMarkup(createElement(MuseumProvider, null, createElement(Page)));
  assert.match(html, /生命之光/);
  assert.match(html, /07 · 08 · 15/);
  assert.match(html, /正在打开生命之光/);
  assert.doesNotMatch(html, /等级/);
  assert.doesNotMatch(html, /排行榜/);
});

test('buildLifeLightExhibits excludes unlit activities and never invents lights', () => {
  const now = Date.parse('2026-10-20T00:00:00Z');
  const unlit = computeLifeLight(null, [], now);
  const lit = computeLifeLight({ relationState: 'active' }, [{ occurredAt: now - 86_400_000 }], now);
  const exhibits = buildLifeLightExhibits([
    {
      activity: {
        id: 'act:sports:running',
        hallCode: 'sports',
        categoryCode: 'sports.running',
        name: '跑步',
        iconKey: 'footprints',
        sourceType: 'system',
        ownerProfileId: null,
      },
      relation: null,
      light: unlit,
      records: [],
    },
    {
      activity: {
        id: 'act:talent:piano',
        hallCode: 'talent',
        categoryCode: 'talent.instrument',
        name: '钢琴',
        iconKey: 'music',
        sourceType: 'system',
        ownerProfileId: null,
      },
      relation: {
        id: 'rel-1',
        museumId: 'm1',
        activityId: 'act:talent:piano',
        relationState: 'active',
        startedOn: '2026-10-19',
        endedOn: null,
        note: null,
      },
      light: lit,
      records: [],
    },
  ]);
  assert.equal(exhibits.length, 1);
  assert.equal(exhibits[0]?.id, 'act:talent:piano');
  assert.ok((exhibits[0]?.historicalPresence ?? 0) > 0);
});
