import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import WorkHallPage from '../app/work/page';
import PetsHallPage from '../app/pets/page';
import SocialHallPage from '../app/social/page';
import LifeHallPage from '../app/life/page';
import ExperienceHallPage from '../app/experience/page';
import { WORK_LIBRARY } from './museum/work-library';
import { PETS_LIBRARY } from './museum/pets-library';
import { SOCIAL_LIBRARY } from './museum/social-library';
import { LIFE_LIBRARY } from './museum/life-library';
import { EXPERIENCE_LIBRARY } from './museum/experience-library';
import { MuseumProvider } from './museum/museum-provider';

test('Final 5 Grand Slam halls provide rich curated inspiration libraries', () => {
  assert.ok(WORK_LIBRARY.length >= 18, `Expected 18+ work chapters, got ${WORK_LIBRARY.length}`);
  assert.ok(PETS_LIBRARY.length >= 14, `Expected 14+ pet companions, got ${PETS_LIBRARY.length}`);
  assert.ok(SOCIAL_LIBRARY.length >= 15, `Expected 15+ social companions, got ${SOCIAL_LIBRARY.length}`);
  assert.ok(LIFE_LIBRARY.length >= 16, `Expected 16+ life prompts, got ${LIFE_LIBRARY.length}`);
  assert.ok(EXPERIENCE_LIBRARY.length >= 16, `Expected 16+ experience milestones, got ${EXPERIENCE_LIBRARY.length}`);
});

test('Final 5 Grand Slam pages render inside shared HallShell without fabricated records on first paint', () => {
  for (const [label, Component] of [
    ['work', WorkHallPage],
    ['pets', PetsHallPage],
    ['social', SocialHallPage],
    ['life', LifeHallPage],
    ['experience', ExperienceHallPage],
  ] as const) {
    const html = renderToStaticMarkup(createElement(MuseumProvider, null, createElement(Component)));
    assert.match(html, /class="hall-stage"/, `${label} should render inside HallShell`);
    assert.ok(!html.includes('已收录 1 件'), `${label} must not fabricate user counts before load`);
  }
});
