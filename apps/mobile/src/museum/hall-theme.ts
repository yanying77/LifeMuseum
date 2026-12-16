import { nativeTokens } from '@lifemuseum/design-tokens/native';

/*
 * The museum interior is one material: dark stone, bronze accents, warm light.
 * Mobile screens follow the 3D hall instead of the light editorial palette, so
 * walking from the hall into a room never changes the lighting.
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
    'action-text': '#15190f',
    cinema: scene.bronze,
    focus: scene.screen,
  },
} as const;

export type HallPalette = typeof hallPalette;
