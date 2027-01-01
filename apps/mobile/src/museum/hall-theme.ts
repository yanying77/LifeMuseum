import { nativeTokens } from '@lifemuseum/design-tokens/native';

/*
 * The museum interior is one material: dark stone, bronze accents, warm light.
 * Mobile screens consume generated semantic scene tokens directly so lighting
 * and contrast stay unified across platforms without hardcoded hex colors.
 */
const scene = nativeTokens.light.scene;

export const hallPalette = {
  color: {
    canvas: scene.canvas,
    surface: scene.panel,
    text: scene.text,
    muted: scene.muted,
    border: scene.border,
    action: scene.screen,
    'action-text': scene['action-text'],
    cinema: scene.bronze,
    teal: scene.teal,
    tealBright: scene['teal-bright'],
    danger: scene.danger,
    dangerBg: scene['danger-bg'],
    dangerText: scene['danger-text'],
    ok: scene.ok,
    focus: scene.screen,
  },
  radius: nativeTokens.light.radius,
} as const;

export type HallPalette = typeof hallPalette;
