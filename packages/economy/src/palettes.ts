/*
 * Colour sets for the whole app, bought once with coins. Purely how it looks: nothing in the
 * games changes. The rose set is the original and always there.
 */

export interface Palette {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  /** Swatches for the picker: main, soft, ink. */
  readonly swatch: readonly [string, string, string];
  /** Opened by finishing the journey, never sold. */
  readonly prestige?: boolean;
}

export const PALETTES: readonly Palette[] = [
  { id: 'rose', name: 'ורוד', price: 0, swatch: ['#E8319F', '#FF7CC9', '#A3227A'] },
  { id: 'mint', name: 'מנטה', price: 4000, swatch: ['#12B87C', '#6FF0BD', '#0D7A55'] },
  { id: 'lavender', name: 'לבנדר', price: 4000, swatch: ['#9A63FF', '#CBB0FF', '#6A35D6'] },
  { id: 'sea', name: 'ים', price: 5000, swatch: ['#1696D6', '#7FD8FF', '#0B6B9E'] },
  { id: 'sunset', name: 'שקיעה', price: 6000, swatch: ['#E8691A', '#FFB27A', '#B3480B'] },
  { id: 'gold', name: 'זהב', price: 0, prestige: true, swatch: ['#FFC928', '#FFDF7A', '#C48A00'] },
];

export const PALETTE_PREFIX = 'palette:';
export const paletteId = (id: string) => `${PALETTE_PREFIX}${id}`;
export const paletteById = (id: string) => PALETTES.find((p) => p.id === id);
