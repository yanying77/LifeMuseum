import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import TravelPage from '../app/travel/page.js';
import { MuseumProvider } from '../src/museum/museum-provider.js';
import { TMAP_PROXY_SERVICE_HOST, TMAP_SDK_URL } from '../src/museum/tmap.js';

test('Tencent Maps loader uses the proxy without a front-end key', () => {
  assert.equal(TMAP_SDK_URL, 'https://map.qq.com/api/gljs?v=1.exp');
  assert.doesNotMatch(TMAP_SDK_URL, /[?&]key=/);
  assert.match(TMAP_PROXY_SERVICE_HOST, /__WB_HTTP_PORT__/);
  assert.match(TMAP_PROXY_SERVICE_HOST, /__WB_TMAP_SECRET__/);
});

test('travel page states the globe deferral and regional provider boundary', () => {
  const html = renderToStaticMarkup(
    createElement(MuseumProvider, null, createElement(TravelPage)),
  );
  assert.match(html, /全球 3D 地球 · 暂缓/);
  assert.match(html, /区域 3D\/2D 地图 · 腾讯位置服务/);
  assert.match(html, /前端不保存任何密钥/);
  assert.doesNotMatch(html, /Google Maps|Mapbox|OpenStreetMap/i);
});
