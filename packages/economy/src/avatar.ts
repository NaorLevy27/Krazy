/*
 * The player's own character: a few free choices (hair, skin, a basic top) and wardrobe
 * pieces bought with stars. Kept small on purpose: a character for the city, not a dress-up game.
 */

export type HairStyle = 'short' | 'long' | 'bun' | 'curly';
export type WearSlot = 'top' | 'hat' | 'glasses' | 'extra';

export interface Avatar {
  readonly hair: HairStyle;
  readonly hairColor: string;
  readonly skin: string;
  readonly top: string;
  readonly hat: string | null;
  readonly glasses: string | null;
  readonly extra: string | null;
}

export const HAIR_STYLES: readonly { id: HairStyle; name: string }[] = [
  { id: 'short', name: 'קצר' },
  { id: 'long', name: 'ארוך' },
  { id: 'bun', name: 'קוקו' },
  { id: 'curly', name: 'מתולתל' },
];

export const HAIR_COLORS = ['#3B2A25', '#76564E', '#B5804F', '#E2B866', '#C2564B'] as const;
export const SKIN_TONES = ['#F7DCC9', '#EEC6A8', '#D9A47E', '#B07A55', '#7E5338'] as const;

export interface WearItem {
  readonly id: string;
  readonly slot: WearSlot;
  readonly name: string;
  readonly price: number;
  /** Won with arcade tickets only, never sold. */
  readonly arcade?: boolean;
}

/** Tops with price 0 are the free basics. */
export const WEAR: readonly WearItem[] = [
  { id: 'tee-rose', slot: 'top', name: 'חולצה ורודה', price: 0 },
  { id: 'tee-sage', slot: 'top', name: 'חולצה ירוקה', price: 0 },
  { id: 'tee-sea', slot: 'top', name: 'חולצה תכלת', price: 0 },
  { id: 'tee-cream', slot: 'top', name: 'חולצה לבנה', price: 0 },
  { id: 'stripes', slot: 'top', name: 'חולצת פסים', price: 8 },
  { id: 'hoodie', slot: 'top', name: 'קפוצ׳ון', price: 10 },
  { id: 'dress', slot: 'top', name: 'שמלה', price: 12 },
  { id: 'overalls', slot: 'top', name: 'סרבל', price: 12 },
  { id: 'cap', slot: 'hat', name: 'כובע מצחייה', price: 8 },
  { id: 'beanie', slot: 'hat', name: 'כובע צמר', price: 8 },
  { id: 'straw', slot: 'hat', name: 'כובע קש', price: 10 },
  { id: 'crown', slot: 'hat', name: 'כתר', price: 40 },
  { id: 'round', slot: 'glasses', name: 'משקפיים עגולים', price: 6 },
  { id: 'sun', slot: 'glasses', name: 'משקפי שמש', price: 8 },
  { id: 'scarf', slot: 'extra', name: 'צעיף', price: 8 },
  { id: 'bag', slot: 'extra', name: 'תיק צד', price: 10 },
  { id: 'flower', slot: 'extra', name: 'פרח בשיער', price: 6 },
  { id: 'headphones', slot: 'hat', name: 'אוזניות', price: 0, arcade: true },
  { id: 'star-glasses', slot: 'glasses', name: 'משקפי כוכב', price: 0, arcade: true },
];

export const WEAR_PREFIX = 'wear:';
export const wearId = (id: string) => `${WEAR_PREFIX}${id}`;
export const wearById = (id: string) => WEAR.find((w) => w.id === id);

export const DEFAULT_AVATAR: Avatar = { hair: 'long', hairColor: HAIR_COLORS[1], skin: SKIN_TONES[0], top: 'tee-rose', hat: null, glasses: null, extra: null };

/** Wardrobe pieces owned: the free ones and every one bought. */
export function wardrobe(purchases: readonly { itemId: string }[]): Set<string> {
  const owned = new Set(WEAR.filter((w) => w.price === 0 && !w.arcade).map((w) => w.id));
  for (const p of purchases) if (p.itemId.startsWith(WEAR_PREFIX)) owned.add(p.itemId.slice(WEAR_PREFIX.length));
  return owned;
}

/** An avatar as saved, made safe: unknown or unowned pieces fall back to the defaults. */
export function cleanAvatar(raw: Partial<Avatar> | null | undefined, owned: ReadonlySet<string>): Avatar {
  const a = { ...DEFAULT_AVATAR, ...(raw ?? {}) };
  const ok = (id: string | null, slot: WearSlot) => (id && wearById(id)?.slot === slot && owned.has(id) ? id : null);
  return {
    hair: HAIR_STYLES.some((h) => h.id === a.hair) ? a.hair : DEFAULT_AVATAR.hair,
    hairColor: typeof a.hairColor === 'string' ? a.hairColor : DEFAULT_AVATAR.hairColor,
    skin: typeof a.skin === 'string' ? a.skin : DEFAULT_AVATAR.skin,
    top: ok(a.top, 'top') ?? DEFAULT_AVATAR.top,
    hat: ok(a.hat, 'hat'),
    glasses: ok(a.glasses, 'glasses'),
    extra: ok(a.extra, 'extra'),
  };
}
