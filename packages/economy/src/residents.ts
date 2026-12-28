import type { Layout } from './city';

/*
 * Residents: who lives and works in the city. Homes bring families, shops and landmarks bring
 * a few people each; parks and trees bring none.
 */

export const RESIDENTS: Readonly<Record<string, number>> = {
  'pink-house': 4,
  'beach-house': 4,
  'hill-house': 6,
  'tree-house': 2,
  cafe: 2,
  bakery: 2,
  'flower-shop': 2,
  'ice-cream': 1,
  library: 3,
  'clock-tower': 1,
  greenhouse: 1,
  lighthouse: 2,
  boat: 1,
  pier: 1,
};

/** `housed`: the people in the city's own homes, whose number depends on their level. */
export function population(layout: Layout, housed = 0): number {
  return layout.reduce((sum, p) => sum + (RESIDENTS[p.itemId] ?? 0), housed);
}

/** People out walking: one for every two residents, capped so older phones keep up. */
export const walkersFor = (pop: number) => Math.min(36, Math.ceil(pop / 2));
