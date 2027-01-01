/*
 * The player's own character. Looks (hair, face, skin) are free choices; clothes and
 * companions are bought with coins, or found in packs. How a piece is drawn is plain data
 * (`art`): a shape the pixel painter knows, and its colours. A new piece is one line here.
 */

import { readKrazyk } from './krazyks';

export type WearSlot = 'top' | 'bottom' | 'shoes' | 'hat' | 'glasses' | 'extra' | 'pet' | 'aura';
export type Rarity4 = 'common' | 'rare' | 'epic' | 'legendary';

export interface Avatar {
  readonly hair: string;
  readonly hairColor: string;
  readonly skin: string;
  readonly eyes?: string;
  readonly eyeColor?: string;
  readonly mouth?: string;
  readonly face?: string;
  readonly beard?: string;
  readonly top: string;
  readonly bottom?: string;
  readonly shoes?: string;
  readonly hat: string | null;
  readonly glasses: string | null;
  readonly extra: string | null;
  readonly pet?: string | null;
  readonly aura?: string | null;
  /** The Krazyk that comes along: "s1:3". */
  readonly buddy?: string | null;
}

export interface Choice {
  readonly id: string;
  readonly name: string;
}
const pick = (...all: readonly (readonly [string, string])[]): readonly Choice[] => all.map(([id, name]) => ({ id, name }));

export const HAIR_STYLES = pick(['short', 'קצר'], ['long', 'ארוך'], ['bun', 'קוקו'], ['curly', 'מתולתל'], ['bob', 'קארה'], ['pony', 'קוקו צד'], ['braids', 'צמות'], ['spiky', 'קוצים'], ['mohawk', 'מוהוק'], ['afro', 'אפרו'], ['wavy', 'גלי'], ['side', 'שביל בצד'], ['buzz', 'קצוץ'], ['bald', 'בלי שיער']);
export const EYES = pick(['round', 'עגולות'], ['big', 'גדולות'], ['lash', 'ריסים'], ['happy', 'מחייכות'], ['sleepy', 'ישנוניות'], ['sharp', 'חדות'], ['wink', 'קריצה'], ['dots', 'נקודות']);
export const MOUTHS = pick(['smile', 'חיוך'], ['grin', 'שיניים'], ['open', 'צחוק'], ['flat', 'רגוע'], ['smirk', 'חצי חיוך'], ['tongue', 'לשון'], ['lips', 'שפתיים'], ['cat', 'חתולי']);
export const FACES = pick(['blush', 'סומק'], ['none', 'חלק'], ['freckles', 'נמשים'], ['mole', 'נקודת חן'], ['stars', 'כוכבים'], ['paint', 'צבעי מלחמה']);
export const BEARDS = pick(['none', 'בלי'], ['stubble', 'זיפים'], ['mustache', 'שפם'], ['goatee', 'זקן צרפתי'], ['full', 'זקן מלא']);

export const HAIR_COLORS = ['#3B2A25', '#76564E', '#B5804F', '#E2B866', '#C2564B', '#1B1B26', '#A8A8B8', '#F4F0E6', '#F26FA8', '#8A5BE0', '#3F86E8', '#2FB59A', '#7CC243', '#FF8A3D'] as const;
export const SKIN_TONES = ['#F7DCC9', '#EEC6A8', '#D9A47E', '#B07A55', '#7E5338', '#5A3926'] as const;
export const EYE_COLORS = ['#4A3530', '#2F6FB5', '#3E8E52', '#7A4FB0', '#8A5A2B', '#C2384A', '#1B1B26'] as const;

/** A shape the painter knows, its colours, and a mark on it. */
export interface WearArt {
  readonly s: string;
  readonly c?: string;
  readonly d?: string;
  readonly m?: string;
}

export interface WearItem {
  readonly id: string;
  readonly slot: WearSlot;
  readonly name: string;
  readonly price: number;
  readonly rarity: Rarity4;
  readonly art: WearArt;
  /** Found in packs only, never sold. */
  readonly pack?: boolean;
  /** Won in the old arcade only. */
  readonly arcade?: boolean;
}

const sold = (slot: WearSlot, id: string, name: string, stars: number, art: WearArt, rarity: Rarity4 = stars >= 30 ? 'rare' : 'common'): WearItem => ({ id, slot, name, price: stars * 100, art, rarity });
const packed = (slot: WearSlot, id: string, name: string, rarity: Rarity4, art: WearArt): WearItem => ({ id, slot, name, price: 0, art, rarity, pack: true });

/** Pieces with price 0 that are not from a pack are the free basics. */
export const WEAR: readonly WearItem[] = [
  sold('top', 'tee-rose', 'חולצה ורודה', 0, { s: 'tee', c: '#E9A3AE' }),
  sold('top', 'tee-sage', 'חולצה ירוקה', 0, { s: 'tee', c: '#9DBE9A' }),
  sold('top', 'tee-sea', 'חולצה תכלת', 0, { s: 'tee', c: '#9CC3D3' }),
  sold('top', 'tee-cream', 'חולצה לבנה', 0, { s: 'tee', c: '#FBF4EC' }),
  sold('top', 'tee-black', 'חולצה שחורה', 0, { s: 'tee', c: '#33303F' }),
  sold('top', 'tee-heart', 'חולצת לב', 6, { s: 'tee', c: '#FBF4EC', m: 'heart', d: '#E0405E' }),
  sold('top', 'tee-star', 'חולצת כוכב', 6, { s: 'tee', c: '#3B3170', m: 'star', d: '#FFC928' }),
  sold('top', 'stripes', 'חולצת פסים', 8, { s: 'long', c: '#FBF4EC', m: 'stripes', d: '#E3A5AA' }),
  sold('top', 'sailor', 'חולצת מלחים', 9, { s: 'long', c: '#FFFFFF', m: 'stripes', d: '#3A5E9E' }),
  sold('top', 'hoodie', 'קפוצ׳ון', 10, { s: 'hoodie', c: '#B9A3D6' }),
  sold('top', 'hoodie-lime', 'קפוצ׳ון ליים', 10, { s: 'hoodie', c: '#8FD14F' }),
  sold('top', 'dress', 'שמלה', 12, { s: 'dress', c: '#E9A3AE' }),
  sold('top', 'dress-dots', 'שמלת נקודות', 14, { s: 'dress', c: '#D23F4F', m: 'dots', d: '#FFFFFF' }),
  sold('top', 'dress-night', 'שמלת ערב', 24, { s: 'dress', c: '#2C2A63', m: 'dots', d: '#FFC928' }),
  sold('top', 'overalls', 'סרבל', 12, { s: 'overalls', c: '#8FAFCB', d: '#FBF4EC' }),
  sold('top', 'flannel', 'חולצת משבצות', 14, { s: 'long', c: '#C8453B', m: 'plaid', d: '#7E241F' }),
  sold('top', 'jersey', 'חולצת כדורגל', 15, { s: 'tee', c: '#F2B705', m: 'number', d: '#1F4FA3' }),
  sold('top', 'denim', 'ג׳קט ג׳ינס', 18, { s: 'jacket', c: '#5C86B8', d: '#FBF4EC' }),
  sold('top', 'leather', 'ג׳קט עור', 28, { s: 'jacket', c: '#2B2730', d: '#C9C4D2' }),
  sold('top', 'suit', 'חליפה', 34, { s: 'suit', c: '#2F3A57', d: '#C8344A' }),
  packed('top', 'suit-white', 'חליפה לבנה', 'rare', { s: 'suit', c: '#F2EEE6', d: '#2B2730' }),
  packed('top', 'hoodie-rainbow', 'קפוצ׳ון קשת', 'rare', { s: 'hoodie', c: '#FF6FAE', m: 'rainbow' }),
  packed('top', 'kimono', 'קימונו', 'epic', { s: 'robe', c: '#B83A5B', d: '#FFC928' }),
  packed('top', 'wizard-robe', 'גלימת קוסם', 'epic', { s: 'robe', c: '#4B2E9E', d: '#FFC928', m: 'dots' }),
  packed('top', 'astronaut', 'חליפת חלל', 'epic', { s: 'armor', c: '#EDF0F5', d: '#2FD9FF' }),
  packed('top', 'gold-armor', 'שריון זהב', 'legendary', { s: 'armor', c: '#FFC928', d: '#C2268A' }),

  sold('bottom', 'jeans', 'ג׳ינס', 0, { s: 'long', c: '#4F6FA0' }),
  sold('bottom', 'brown', 'מכנסיים חומים', 0, { s: 'long', c: '#76564E' }),
  sold('bottom', 'black', 'מכנסיים שחורים', 0, { s: 'long', c: '#2B2730' }),
  sold('bottom', 'shorts', 'מכנסיים קצרים', 6, { s: 'shorts', c: '#D9A441' }),
  sold('bottom', 'skirt', 'חצאית', 8, { s: 'skirt', c: '#D66A9B' }),
  sold('bottom', 'skirt-plaid', 'חצאית משבצות', 12, { s: 'skirt', c: '#9E2F3B', d: '#5C1820' }),
  sold('bottom', 'joggers', 'טרנינג', 8, { s: 'long', c: '#6E7A8C', d: '#FFFFFF' }),
  sold('bottom', 'cargo', 'דגמ״ח', 10, { s: 'cargo', c: '#7B8452' }),
  packed('bottom', 'neon', 'מכנסי ניאון', 'rare', { s: 'long', c: '#1B1B26', d: '#35E08A' }),
  packed('bottom', 'tutu', 'טוטו', 'rare', { s: 'skirt', c: '#FFB8DC', d: '#FFFFFF' }),
  packed('bottom', 'gold-pants', 'מכנסי זהב', 'epic', { s: 'long', c: '#E8B92E', d: '#FFF3C2' }),

  sold('shoes', 'boots', 'מגפיים', 0, { s: 'boots', c: '#4A3530' }),
  sold('shoes', 'sneakers', 'סניקרס', 0, { s: 'sneakers', c: '#F4F0E6', d: '#D6457A' }),
  sold('shoes', 'sandals', 'סנדלים', 4, { s: 'sandals', c: '#A9744F' }),
  sold('shoes', 'red-kicks', 'סניקרס אדומים', 10, { s: 'sneakers', c: '#D23F4F', d: '#FFFFFF' }),
  sold('shoes', 'rain', 'מגפי גשם', 8, { s: 'boots', c: '#F2C230' }),
  packed('shoes', 'rollers', 'גלגיליות', 'rare', { s: 'rollers', c: '#2FD9FF', d: '#E8319F' }),
  packed('shoes', 'light-up', 'נעליים מאירות', 'epic', { s: 'sneakers', c: '#1B1B26', d: '#35E08A', m: 'glow' }),
  packed('shoes', 'winged', 'נעלי כנפיים', 'legendary', { s: 'winged', c: '#FFC928', d: '#FFFFFF' }),

  sold('hat', 'cap', 'כובע מצחייה', 8, { s: 'cap', c: '#C97F89' }),
  sold('hat', 'cap-blue', 'מצחייה כחולה', 8, { s: 'cap', c: '#2F6FB5' }),
  sold('hat', 'beanie', 'כובע צמר', 8, { s: 'beanie', c: '#8FAFCB' }),
  sold('hat', 'straw', 'כובע קש', 10, { s: 'straw', c: '#E8C35A', d: '#C97F89' }),
  sold('hat', 'beret', 'ברט', 10, { s: 'beret', c: '#C8344A' }),
  sold('hat', 'bow', 'סרט גדול', 9, { s: 'bow', c: '#F26FA8' }),
  sold('hat', 'cowboy', 'כובע בוקרים', 16, { s: 'cowboy', c: '#9A6236', d: '#4A3530' }),
  sold('hat', 'party', 'כובע מסיבה', 6, { s: 'party', c: '#8A5BE0', d: '#FFC928' }),
  sold('hat', 'chef', 'כובע שף', 14, { s: 'chef', c: '#FFFFFF' }),
  sold('hat', 'crown', 'כתר', 40, { s: 'crown', c: '#FFC928', d: '#C97F89' }),
  packed('hat', 'cat-ears', 'אוזני חתול', 'rare', { s: 'ears', c: '#33303F', d: '#F26FA8' }),
  packed('hat', 'bunny-ears', 'אוזני ארנב', 'rare', { s: 'bunny', c: '#FFFFFF', d: '#F8B6CF' }),
  packed('hat', 'pirate', 'כובע פיראט', 'rare', { s: 'pirate', c: '#2B2730', d: '#FFFFFF' }),
  packed('hat', 'viking', 'קסדת ויקינג', 'epic', { s: 'viking', c: '#A9A3AE', d: '#F4F0E6' }),
  packed('hat', 'wizard', 'כובע קוסם', 'epic', { s: 'wizard', c: '#4B2E9E', d: '#FFC928' }),
  packed('hat', 'halo', 'הילה', 'legendary', { s: 'halo', c: '#FFF3A6' }),
  packed('hat', 'royal', 'כתר מלכותי', 'legendary', { s: 'crown', c: '#FFE27A', d: '#2FD9FF', m: 'tall' }),
  // For whoever built much of the city, before it became the arcade.
  { id: 'founder', slot: 'top', name: 'ז׳קט מייסד האולם', price: 0, rarity: 'legendary', art: { s: 'jacket', c: '#1B1B26', d: '#FFC928' }, arcade: true },
  // One at the end of each month's trail, and nowhere else.
  { id: 'ice-crown', slot: 'hat', name: 'כתר קרח', price: 0, rarity: 'legendary', art: { s: 'ice', c: '#9BE8FF', d: '#FFFFFF' }, arcade: true },
  { id: 'chili-hat', slot: 'hat', name: 'כובע צ׳ילי', price: 0, rarity: 'legendary', art: { s: 'chili', c: '#E0303A', d: '#4FB04A' }, arcade: true },
  { id: 'jester', slot: 'hat', name: 'כובע ליצן', price: 0, rarity: 'legendary', art: { s: 'jester', c: '#8A5BE0', d: '#FFC928' }, arcade: true },
  { id: 'wreath', slot: 'hat', name: 'זר פריחה', price: 0, rarity: 'legendary', art: { s: 'wreath', c: '#5FB86A', d: '#FF9CC8' }, arcade: true },
  { id: 'ufo', slot: 'hat', name: 'עב״ם פרטי', price: 0, rarity: 'legendary', art: { s: 'ufo', c: '#B8C4D8', d: '#35E08A' }, arcade: true },
  { id: 'octopus', slot: 'hat', name: 'תמנון', price: 0, rarity: 'legendary', art: { s: 'octopus', c: '#FF7A59', d: '#C2402A' }, arcade: true },
  // The passes' own: one half way on the free row, one at the end of the gold one.
  { id: 'aurora', slot: 'aura', name: 'זוהר צפוני', price: 0, rarity: 'epic', art: { s: 'aurora', c: '#5CF0B0', d: '#7B8CFF' }, arcade: true },
  { id: 'crystal-wings', slot: 'extra', name: 'כנפי גביש', price: 0, rarity: 'legendary', art: { s: 'crystal', c: '#BFF3FF', d: '#5CB8FF' }, arcade: true },
  { id: 'planets', slot: 'aura', name: 'מערכת שמש', price: 0, rarity: 'epic', art: { s: 'planets', c: '#FFC928', d: '#8A7BFF' }, arcade: true },
  { id: 'jetpack', slot: 'extra', name: 'תרמיל סילון', price: 0, rarity: 'legendary', art: { s: 'jetpack', c: '#DFE6FF', d: '#FF5CA8' }, arcade: true },
  { id: 'sea-bubbles', slot: 'aura', name: 'בועות ים', price: 0, rarity: 'epic', art: { s: 'bubbles', c: '#9BE8FF', d: '#FFFFFF' }, arcade: true },
  { id: 'tentacles', slot: 'extra', name: 'זרועות תמנון', price: 0, rarity: 'legendary', art: { s: 'tentacles', c: '#B06BFF', d: '#FF9CC8' }, arcade: true },
  // The weekly league's, one for each league reached.
  { id: 'league-silver', slot: 'aura', name: 'נצנצי כסף', price: 0, rarity: 'rare', art: { s: 'sparkle', c: '#DFE6FF' }, arcade: true },
  { id: 'league-gold', slot: 'aura', name: 'זוהר זהב', price: 0, rarity: 'epic', art: { s: 'aurora', c: '#FFD23F', d: '#FF8A1F' }, arcade: true },
  { id: 'league-diamond', slot: 'aura', name: 'טבעת יהלום', price: 0, rarity: 'epic', art: { s: 'planets', c: '#5CE1E6', d: '#BFF3FF' }, arcade: true },
  { id: 'league-krazy', slot: 'aura', name: 'להבת Krazy', price: 0, rarity: 'legendary', art: { s: 'fire', c: '#FF5CA8', d: '#FFD23F' }, arcade: true },
  // One secret a month: see secrets.ts.
  { id: 'secret-moon', slot: 'hat', name: 'כתר ירח', price: 0, rarity: 'legendary', art: { s: 'crown', c: '#C9D6FF', d: '#8A7BFF', m: 'tall' }, arcade: true },
  { id: 'secret-shadow', slot: 'extra', name: 'גלימת צל', price: 0, rarity: 'legendary', art: { s: 'cape', c: '#1B1B26' }, arcade: true },
  { id: 'secret-phoenix', slot: 'extra', name: 'כנפי עוף החול', price: 0, rarity: 'legendary', art: { s: 'wings', c: '#FF7A1F', d: '#FFD23F' }, arcade: true },
  { id: 'secret-code', slot: 'glasses', name: 'משקפי קוד', price: 0, rarity: 'legendary', art: { s: 'visor', c: '#35E08A' }, arcade: true },
  { id: 'secret-comet', slot: 'shoes', name: 'נעלי שביט', price: 0, rarity: 'legendary', art: { s: 'winged', c: '#5CE1E6', d: '#FFFFFF' }, arcade: true },
  { id: 'secret-storm', slot: 'aura', name: 'סופת ברקים', price: 0, rarity: 'legendary', art: { s: 'aurora', c: '#5CE1E6', d: '#B06BFF' }, arcade: true },
  { id: 'headphones', slot: 'hat', name: 'אוזניות', price: 0, rarity: 'rare', art: { s: 'headphones', c: '#E8319F' }, arcade: true },

  sold('glasses', 'round', 'משקפיים עגולים', 6, { s: 'round', c: '#4A3530' }),
  sold('glasses', 'square', 'משקפיים מרובעים', 6, { s: 'square', c: '#1B1B26' }),
  sold('glasses', 'sun', 'משקפי שמש', 8, { s: 'sun', c: '#1B1B26' }),
  sold('glasses', 'heart-glasses', 'משקפי לב', 12, { s: 'hearts', c: '#E0405E' }),
  sold('glasses', 'patch', 'רטייה', 8, { s: 'patch', c: '#1B1B26' }),
  packed('glasses', 'visor', 'משקפי עתיד', 'epic', { s: 'visor', c: '#2FD9FF' }),
  packed('glasses', 'pixel-shades', 'משקפי פיקסלים', 'legendary', { s: 'pixel', c: '#000000' }),
  { id: 'star-glasses', slot: 'glasses', name: 'משקפי כוכב', price: 0, rarity: 'rare', art: { s: 'stars', c: '#FFC928' }, arcade: true },

  sold('extra', 'scarf', 'צעיף', 8, { s: 'scarf', c: '#C97F89' }),
  sold('extra', 'bag', 'תיק צד', 10, { s: 'bag', c: '#C98962' }),
  sold('extra', 'flower', 'פרח בשיער', 6, { s: 'flower', c: '#FBE9A2', d: '#C97F89' }),
  sold('extra', 'bowtie', 'פפיון', 6, { s: 'bowtie', c: '#C8344A' }),
  sold('extra', 'necklace', 'שרשרת', 12, { s: 'necklace', c: '#FFC928' }),
  sold('extra', 'backpack', 'תרמיל', 14, { s: 'backpack', c: '#2FB59A' }),
  packed('extra', 'guitar', 'גיטרה', 'rare', { s: 'guitar', c: '#B5662E' }),
  packed('extra', 'cape', 'גלימת גיבור', 'rare', { s: 'cape', c: '#D23F4F' }),
  packed('extra', 'butterfly', 'כנפי פרפר', 'epic', { s: 'wings', c: '#8A5BE0', d: '#2FD9FF' }),
  packed('extra', 'angel', 'כנפי מלאך', 'legendary', { s: 'wings', c: '#FFFFFF', d: '#DDE6F5' }),

  sold('pet', 'cat', 'חתול', 25, { s: 'cat', c: '#E8A04C', d: '#FBF4EC' }),
  sold('pet', 'dog', 'כלב', 25, { s: 'dog', c: '#B07A4A', d: '#FBF4EC' }),
  sold('pet', 'chick', 'אפרוח', 18, { s: 'chick', c: '#FFD84D' }),
  packed('pet', 'bunny', 'ארנב', 'rare', { s: 'bunny', c: '#F4F0E6', d: '#F8B6CF' }),
  packed('pet', 'frog', 'צפרדע', 'rare', { s: 'frog', c: '#6CC04A' }),
  packed('pet', 'black-cat', 'חתול שחור', 'rare', { s: 'cat', c: '#2B2730', d: '#4A4556' }),
  packed('pet', 'robot', 'רובוט', 'epic', { s: 'robot', c: '#A9B4C6', d: '#2FD9FF' }),
  packed('pet', 'ghost', 'רוח רפאים', 'epic', { s: 'ghost', c: '#F2F0FF' }),
  packed('pet', 'dragon', 'דרקון קטן', 'legendary', { s: 'dragon', c: '#D23F4F', d: '#FFC928' }),
  packed('pet', 'unicorn', 'חד קרן', 'legendary', { s: 'unicorn', c: '#FFFFFF', d: '#F26FA8' }),

  sold('aura', 'hearts', 'לבבות', 20, { s: 'hearts', c: '#F26FA8' }),
  packed('aura', 'snow', 'שלג', 'rare', { s: 'snow', c: '#FFFFFF' }),
  packed('aura', 'sparkle', 'נצנצים', 'epic', { s: 'sparkle', c: '#FFF3A6' }),
  packed('aura', 'fire', 'אש', 'legendary', { s: 'fire', c: '#FF8A1F', d: '#FFC928' }),
  packed('aura', 'rainbow', 'קשת', 'legendary', { s: 'rainbow' }),
];

export const WEAR_PREFIX = 'wear:';
export const wearId = (id: string) => `${WEAR_PREFIX}${id}`;
const BY_ID = new Map(WEAR.map((w) => [w.id, w]));
export const wearById = (id: string) => BY_ID.get(id);

export const DEFAULT_AVATAR: Avatar = { hair: 'long', hairColor: HAIR_COLORS[1], skin: SKIN_TONES[0], eyes: 'round', eyeColor: EYE_COLORS[0], mouth: 'smile', face: 'blush', beard: 'none', top: 'tee-rose', bottom: 'brown', shoes: 'boots', hat: null, glasses: null, extra: null, pet: null, aura: null };

/** Slots that are never empty: a tap on what is worn there does nothing. */
export const ALWAYS_WORN: readonly WearSlot[] = ['top', 'bottom', 'shoes'];

/** Wardrobe pieces owned: the free ones and every one bought or found. */
export function wardrobe(purchases: readonly { itemId: string }[]): Set<string> {
  const owned = new Set(WEAR.filter((w) => w.price === 0 && !w.arcade && !w.pack).map((w) => w.id));
  for (const p of purchases) if (p.itemId.startsWith(WEAR_PREFIX)) owned.add(p.itemId.slice(WEAR_PREFIX.length));
  return owned;
}

/** An avatar as saved, made safe: unknown or unowned pieces fall back to the defaults. */
export function cleanAvatar(raw: Partial<Avatar> | null | undefined, owned: ReadonlySet<string>): Avatar {
  const a = { ...DEFAULT_AVATAR, ...(raw ?? {}) };
  const ok = (id: string | null | undefined, slot: WearSlot) => (id && wearById(id)?.slot === slot && owned.has(id) ? id : null);
  const one = (list: readonly Choice[], id: string | undefined, or: string) => (list.some((x) => x.id === id) ? id! : or);
  const hex = (c: unknown, or: string) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : or);
  return {
    hair: one(HAIR_STYLES, a.hair, DEFAULT_AVATAR.hair),
    hairColor: hex(a.hairColor, DEFAULT_AVATAR.hairColor),
    skin: hex(a.skin, DEFAULT_AVATAR.skin),
    eyes: one(EYES, a.eyes, 'round'),
    eyeColor: hex(a.eyeColor, EYE_COLORS[0]),
    mouth: one(MOUTHS, a.mouth, 'smile'),
    face: one(FACES, a.face, 'blush'),
    beard: one(BEARDS, a.beard, 'none'),
    top: ok(a.top, 'top') ?? DEFAULT_AVATAR.top,
    bottom: ok(a.bottom, 'bottom') ?? DEFAULT_AVATAR.bottom!,
    shoes: ok(a.shoes, 'shoes') ?? DEFAULT_AVATAR.shoes!,
    hat: ok(a.hat, 'hat'),
    glasses: ok(a.glasses, 'glasses'),
    extra: ok(a.extra, 'extra'),
    pet: ok(a.pet, 'pet'),
    aura: ok(a.aura, 'aura'),
    ...(readKrazyk(a.buddy) ? { buddy: a.buddy } : {}),
  };
}
