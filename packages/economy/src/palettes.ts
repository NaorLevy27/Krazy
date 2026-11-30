/*
 * Colour sets for the whole app, bought once with stars. Purely how it looks: nothing in the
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
  { id: 'rose', name: 'ורוד', price: 0, swatch: ['#E9BFC2', '#FBEEEE', '#B86E7B'] },
  { id: 'mint', name: 'מנטה', price: 40, swatch: ['#BFDCCB', '#EEF7F1', '#4F8A6A'] },
  { id: 'lavender', name: 'לבנדר', price: 40, swatch: ['#D4C6EA', '#F4F0FB', '#7A62A8'] },
  { id: 'sea', name: 'ים', price: 50, swatch: ['#BBD9E6', '#EEF6FA', '#3F7F9C'] },
  { id: 'sunset', name: 'שקיעה', price: 60, swatch: ['#F4CDA8', '#FDF2E8', '#B5683A'] },
  { id: 'gold', name: 'זהב', price: 0, prestige: true, swatch: ['#F0D9A0', '#FBF5E6', '#A8812E'] },
];

export const PALETTE_PREFIX = 'palette:';
export const paletteId = (id: string) => `${PALETTE_PREFIX}${id}`;
export const paletteById = (id: string) => PALETTES.find((p) => p.id === id);
