import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildTokens } from './build-tokens.mjs';

test('web component tokens reference semantic tokens, not primitive values', () => {
  const output = buildTokens({
    primitive: { color: { sand: { '50': { $type: 'color', $value: '#F8F5EF' } } } },
    semantic: {
      light: { color: { surface: { $type: 'color', $value: '{primitive.color.sand.50}' } } },
      dark: { color: { surface: { $type: 'color', $value: '{primitive.color.sand.50}' } } },
    },
    component: { card: { background: { $type: 'color', $value: '{semantic.color.surface}' } } },
  });
  assert.ok(output.css.includes('--lm-component-card-background: var(--lm-color-surface);'));
  assert.ok(!output.css.includes('--lm-component-card-background: var(--lm-primitive-color-sand-50);'));
});

test('native colors resolve separately for light and dark themes', () => {
  const output = buildTokens({
    primitive: { color: {
      sand: { '50': { $type: 'color', $value: '#F8F5EF' } },
      ink: { '900': { $type: 'color', $value: '#211F1B' } },
    } },
    semantic: {
      light: { color: { canvas: { $type: 'color', $value: '{primitive.color.sand.50}' } } },
      dark: { color: { canvas: { $type: 'color', $value: '{primitive.color.ink.900}' } } },
    },
    component: {},
  });
  assert.equal(output.native.light.color.canvas, '#F8F5EF');
  assert.equal(output.native.dark.color.canvas, '#211F1B');
});

test('small cinema labels remain legible against surfaces in both themes', () => {
  const source = JSON.parse(readFileSync(join(import.meta.dirname, '../src/tokens.json'), 'utf8'));
  const { native } = buildTokens(source);
  const luminance = (hex) => {
    const channels = hex.slice(1).match(/../g).map((pair) => Number.parseInt(pair, 16) / 255);
    return channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  };
  for (const theme of ['light', 'dark']) {
    const a = luminance(native[theme].color.cinema);
    const b = luminance(native[theme].color.surface);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    assert.ok(ratio >= 4.5, `${theme} cinema text contrast ${ratio.toFixed(2)}:1 is under 4.5:1`);
  }
});
