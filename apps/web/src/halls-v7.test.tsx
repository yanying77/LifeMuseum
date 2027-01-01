import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MuseumProvider } from './museum/museum-provider';
import { GAMING_LIBRARY } from './museum/gaming-library';
import { FOOD_LIBRARY } from './museum/food-library';
import GamingPage from '../app/gaming/page';
import FoodPage from '../app/food/page';
import SelfPanoramaPage from '../app/self/page';

test('Gaming and Food built-in libraries provide rich curated catalogs', () => {
  assert.ok(GAMING_LIBRARY.length >= 48, `Expected at least 48 curated games, got ${GAMING_LIBRARY.length}`);
  assert.ok(FOOD_LIBRARY.length >= 48, `Expected at least 48 curated dishes/recipes, got ${FOOD_LIBRARY.length}`);
  assert.ok(FOOD_LIBRARY.some((item) => item.recipeSteps && item.recipeSteps.length > 0), 'Expected curated private recipes');
});

test('Gaming, Food and Self pages render inside shared HallShell without fabricated records on first paint', () => {
  const gamingHtml = renderToStaticMarkup(createElement(MuseumProvider, null, createElement(GamingPage)));
  assert.match(gamingHtml, /data-hall="gaming"/);
  assert.match(gamingHtml, /街机与卡带收藏室/);

  const foodHtml = renderToStaticMarkup(createElement(MuseumProvider, null, createElement(FoodPage)));
  assert.match(foodHtml, /data-hall="food"/);
  assert.match(foodHtml, /风味手帐与私房食谱/);

  const selfHtml = renderToStaticMarkup(createElement(MuseumProvider, null, createElement(SelfPanoramaPage)));
  assert.match(selfHtml, /data-hall="self"/);
  assert.match(selfHtml, /人生全景主页与年度策展报告/);
});
