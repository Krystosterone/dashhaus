/** A colour's chroma and hue, in OKLCH. Lightness comes from the theme. */
export interface Hue { chroma: number; hue: number }

/**
 * The palette: the colours the dashboard's `accent` and a card's `color` choose from. tokens.css holds the same numbers
 * under `data-color`, and `styles/rules.test.ts` compares the two. Coral isn't one: it means a warning (spec/orb.md → One palette).
 */
export const PALETTE = {
  sky: { chroma: 0.09, hue: 235 },
  sage: { chroma: 0.08, hue: 150 },
  yellow: { chroma: 0.145, hue: 92 },
  orange: { chroma: 0.11, hue: 65 },
  pink: { chroma: 0.09, hue: 355 },
  lilac: { chroma: 0.08, hue: 300 },
} satisfies Record<string, Hue>;

export type CardColor = keyof typeof PALETTE;

export const CARD_COLORS = Object.keys(PALETTE) as CardColor[];
