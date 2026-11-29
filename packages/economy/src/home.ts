/*
 * The player's home: one room, furnished piece by piece. Each piece has its own spot in the
 * room, so there is nothing to arrange: buy it and it is there. The shelf shows achievements.
 */

export interface Furniture {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  /** Won with arcade tickets only, never sold. */
  readonly arcade?: boolean;
}

export const FURNITURE: readonly Furniture[] = [
  { id: 'rug', name: 'שטיח', price: 6 },
  { id: 'plant', name: 'עציץ', price: 6 },
  { id: 'lamp', name: 'מנורת רצפה', price: 8 },
  { id: 'picture', name: 'תמונה על הקיר', price: 8 },
  { id: 'sofa', name: 'ספה', price: 18 },
  { id: 'table', name: 'שולחן קפה', price: 10 },
  { id: 'bookcase', name: 'כוננית ספרים', price: 16 },
  { id: 'window', name: 'חלון עם וילון', price: 12 },
  { id: 'cat', name: 'חתול', price: 25 },
  { id: 'arcade', name: 'מכונת ארקייד', price: 0, arcade: true },
];

export const WALLS = ['#F6E3DE', '#E7EFE3', '#E2ECF2', '#F3EAD9'] as const;

export const FURN_PREFIX = 'furn:';
export const furnId = (id: string) => `${FURN_PREFIX}${id}`;
export const furnitureOwned = (purchases: readonly { itemId: string }[]) =>
  new Set(purchases.filter((p) => p.itemId.startsWith(FURN_PREFIX)).map((p) => p.itemId.slice(FURN_PREFIX.length)));
