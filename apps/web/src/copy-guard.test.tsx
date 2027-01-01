import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

/*
 * Copy guard.
 *
 * The hall pages once shipped engineering notes as body copy: test catalogs,
 * provider ids, coordinate systems, adapter boundaries and "clicking twice"
 * explanations. These are source-level strings, not runtime data, so a static
 * scan is the cheapest way to stop them from creeping back into user surfaces.
 */
const PAGES = [
  '../app/self/page.tsx',
  '../app/cinema/page.tsx',
  '../app/novel/page.tsx',
  '../app/music/page.tsx',
  '../app/gaming/page.tsx',
  '../app/travel/page.tsx',
  '../app/lifelight/page.tsx',
  '../app/studio/page.tsx',
  '../app/food/page.tsx',
  '../app/objects/page.tsx',
  '../app/work/page.tsx',
  '../app/events/page.tsx',
  '../app/pets/page.tsx',
  '../app/social/page.tsx',
  '../app/life/page.tsx',
  '../app/experience/page.tsx',
  '../app/wishes/page.tsx',
  '../app/backup/page.tsx',
  '../app/timeline/page.tsx',
  '../src/museum/travel-journal.tsx',
] as const;

const FORBIDDEN = [
  '模拟错误',
  '测试目录',
  '合成测试数据',
  '重复点击',
  'Argon2id',
  'AES-256-GCM',
  'GCJ-02',
  '适配器',
  'V0 SPIKE',
  '原版界面',
  '前端不保存任何密钥',
  '本轮不绘制',
  '把一段旅途，收入馆中',
] as const;

function source(path: string): string {
  return readFileSync(new URL(path, import.meta.url), 'utf8');
}

test('hall pages carry no engineering notes as visible copy', () => {
  for (const page of PAGES) {
    const text = source(page);
    for (const phrase of FORBIDDEN) {
      assert.ok(!text.includes(phrase), `${page} still contains "${phrase}"`);
    }
  }
});

test('hall pages share one shell instead of hand-built headers', () => {
  for (const page of PAGES.slice(0, 19)) {
    const text = source(page);
    assert.match(text, /from '\.\.\/\.\.\/src\/museum\/hall-shell'/, `${page} does not use the shared hall shell`);
    assert.ok(!text.includes('site-header'), `${page} still builds its own header`);
  }
});
