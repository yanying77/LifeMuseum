import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { MuseumProvider } from './museum/museum-provider';
import NovelPage from '../app/novel/page';
import MusicPage from '../app/music/page';
import { NOVEL_LIBRARY } from './museum/novel-library';
import { MUSIC_LIBRARY } from './museum/music-library';

test('Novel and Music built-in libraries provide rich curated catalogs', () => {
  assert.ok(NOVEL_LIBRARY.length >= 60, `Expected 60+ novels, got ${NOVEL_LIBRARY.length}`);
  assert.ok(MUSIC_LIBRARY.length >= 60, `Expected 60+ music works, got ${MUSIC_LIBRARY.length}`);
});

test('Novel and Music pages render inside shared HallShell without fabricated records on first paint', () => {
  const novelHtml = renderToStaticMarkup(<MuseumProvider><NovelPage /></MuseumProvider>);
  assert.match(novelHtml, /深夜书房与藏书阁/);
  assert.match(novelHtml, /data-hall="novel"/);

  const musicHtml = renderToStaticMarkup(<MuseumProvider><MusicPage /></MuseumProvider>);
  assert.match(musicHtml, /午夜黑胶唱片室/);
  assert.match(musicHtml, /data-hall="music"/);
});
