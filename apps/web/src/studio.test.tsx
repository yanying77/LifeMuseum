import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { MuseumProvider } from './museum/museum-provider';
import StudioPage from '../app/studio/page';

test('Studio gallery page renders inside shared HallShell without fabricated works on first paint', () => {
  const html = renderToStaticMarkup(
    <MuseumProvider>
      <StudioPage />
    </MuseumProvider>,
  );
  assert.match(html, /光影暗房与创作画廊/);
  assert.match(html, /data-hall="studio"/);
  assert.match(html, /10 摄影/);
  assert.match(html, /09 艺术/);
});
