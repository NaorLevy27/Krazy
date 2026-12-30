import { createRng, localDay } from '@krazy/game-sdk';
import { WEAR, wearById, type Rarity4, type WearItem } from './avatar';
import { packPool, PACKS, RARITIES, type Pack } from './packs';

/*
 * The character's shop. Packs are luck; the shelf beside them is not: a few pieces change every
 * week, one a day is cheaper, and all of them say their price. A double melts into chili powder,
 * and powder makes the very piece one wants.
 */

const DAY = 86_400_000;
/** Whole days since a Sunday, by the calendar of the phone. */
const dayNo = (now: number) => {
  const [y, m, d] = localDay(new Date(now)).split('-').map(Number) as [number, number, number];
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 27)) / DAY);
};
export const weekNo = (now: number) => Math.floor(dayNo(now) / 7);

/* ---------- the week's theme ---------- */

export interface PackTheme {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly items: readonly string[];
}
export const THEMES: readonly PackTheme[] = [
  { id: 'magic', name: 'קסם', icon: '🔮', items: ['wizard-robe', 'wizard', 'sparkle', 'unicorn', 'halo', 'butterfly', 'dress-night', 'tee-star', 'flower', 'black-cat'] },
  { id: 'party', name: 'מסיבה', icon: '🎉', items: ['party', 'hoodie-rainbow', 'light-up', 'neon', 'pixel-shades', 'heart-glasses', 'rainbow', 'bowtie', 'rollers', 'dress-dots'] },
  { id: 'zoo', name: 'חיות', icon: '🐾', items: ['cat-ears', 'bunny-ears', 'cat', 'dog', 'chick', 'bunny', 'frog', 'black-cat', 'dragon', 'unicorn'] },
  { id: 'heroes', name: 'גיבורים', icon: '🦸', items: ['cape', 'gold-armor', 'winged', 'visor', 'viking', 'fire', 'pirate', 'patch', 'leather', 'dragon'] },
  { id: 'space', name: 'חלל', icon: '🚀', items: ['astronaut', 'visor', 'robot', 'light-up', 'neon', 'sparkle', 'pixel-shades', 'tee-star', 'winged', 'cap-blue'] },
  { id: 'royal', name: 'ארמון', icon: '👑', items: ['crown', 'royal', 'suit', 'suit-white', 'gold-pants', 'dress-night', 'necklace', 'bow', 'angel', 'kimono'] },
  { id: 'music', name: 'במה', icon: '🎸', items: ['guitar', 'leather', 'sun', 'pixel-shades', 'neon', 'fire', 'rollers', 'skirt-plaid', 'cowboy', 'light-up'] },
];
/** The first ones are safe: nothing comes twice in them. After that a double may come, and melts. */
export const SAFE_PACKS = 5;
/** This many packs with nothing legendary, and the next one has it. */
export const LEGENDARY_IN = 12;
/** How often a place of the wished piece's rarity is that very piece. */
export const WISH_CHANCE = 0.3;
export const themeAt = (now: number): PackTheme => THEMES[((weekNo(now) % THEMES.length) + THEMES.length) % THEMES.length]!;
export const THEME_PACK: Pack = { id: 'theme', name: 'חבילת נושא', price: 6_500, count: 3, odds: { common: 25, rare: 45, epic: 22, legendary: 8 }, sure: 'rare' };
export const packById = (id: string): Pack | undefined => (id === THEME_PACK.id ? THEME_PACK : PACKS.find((p) => p.id === id));

/* ---------- opening one ---------- */

export interface Found {
  readonly w: WearItem;
  /** Already owned: it melts into this much powder. */
  readonly dust: number;
}
export const DUST: Readonly<Record<Rarity4, number>> = { common: 8, rare: 18, epic: 45, legendary: 120 };
export const COOK: Readonly<Record<Rarity4, number>> = { common: 60, rare: 140, epic: 360, legendary: 900 };
export const dustItem = (n: number) => `dust:${n}`;
export const cookItem = (w: WearItem) => `cook:${w.id}:${COOK[w.rarity]}`;

/** Everything that can be in a pack at all, owned or not. */
const ALL = WEAR.filter((w) => !w.arcade && (w.pack || w.price > 0));
export interface PackLuck {
  readonly owned: ReadonlySet<string>;
  readonly wish?: string | null;
  /** Packs opened before, and how many since the last legendary piece. */
  readonly opened: number;
  readonly dry: number;
  readonly theme?: PackTheme;
}
export function rollPack(pack: Pack, luck: PackLuck, rand: () => number): Found[] {
  if (!packPool(luck.owned).length) return [];
  const inTheme = pack.id === THEME_PACK.id && luck.theme ? new Set(luck.theme.items) : null;
  const pool = ALL.filter((w) => !inTheme || inTheme.has(w.id));
  const out: Found[] = [], here = new Set<string>();
  const one = <T,>(l: readonly T[]) => l[Math.floor(rand() * l.length) % l.length]!;
  const place = (floor: number) => {
    const total = RARITIES.slice(floor).reduce((n, r) => n + pack.odds[r], 0);
    let roll = rand() * total, want = RARITIES.length - 1;
    for (let i = floor; i < RARITIES.length; i++)
      if ((roll -= pack.odds[RARITIES[i]!]) < 0) {
        want = i;
        break;
      }
    const wish = luck.wish ? wearById(luck.wish) : undefined;
    if (wish && wish.rarity === RARITIES[want] && !luck.owned.has(wish.id) && !here.has(wish.id) && (!inTheme || inTheme.has(wish.id)) && rand() < WISH_CHANCE) return take(wish);
    // The rarity rolled, and the nearest one, the better first, when the theme has none of it.
    for (const i of [want, ...[1, 2, 3].flatMap((d) => [want + d, want - d])].filter((x) => x >= floor && x < RARITIES.length)) {
      const all = pool.filter((w) => w.rarity === RARITIES[i] && !here.has(w.id)), fresh = all.filter((w) => !luck.owned.has(w.id));
      // Safe packs hold only new ones; later a new one is still twice as likely as chance.
      const from = fresh.length && (luck.opened < SAFE_PACKS || rand() < 0.5) ? fresh : all;
      if (from.length && (luck.opened >= SAFE_PACKS || fresh.length)) return take(one(from));
    }
    const left = packPool(luck.owned).filter((w) => !here.has(w.id));
    const any = left.length ? left : ALL.filter((w) => !here.has(w.id));
    take(one(any));
  };
  const take = (w: WearItem) => {
    here.add(w.id);
    out.push({ w, dust: luck.owned.has(w.id) ? DUST[w.rarity] : 0 });
  };
  for (let i = 0; i < pack.count - 1; i++) place(0);
  place(luck.dry >= LEGENDARY_IN && !out.some((f) => f.w.rarity === 'legendary') ? RARITIES.length - 1 : RARITIES.indexOf(pack.sure));
  return out.sort((a, b) => RARITIES.indexOf(a.w.rarity) - RARITIES.indexOf(b.w.rarity));
}

/** What was opened so far, read from the purchases: a pack is written after its finds. */
export function packsSoFar(purchases: readonly { readonly itemId: string }[]): { readonly opened: number; readonly dry: number } {
  let opened = 0, dry = 0;
  for (const { itemId } of purchases) {
    if (!itemId.startsWith('pack:')) continue;
    opened++;
    dry = itemId.endsWith(':star') ? 0 : dry + 1;
  }
  return { opened, dry };
}
/** The record of an opened pack; it says if it had a legendary one. */
export const packItem = (id: string, found: readonly Found[]) => `pack:${id}${found.some((f) => f.w.rarity === 'legendary') ? ':star' : ''}`;

/* ---------- the shelf ---------- */

/** What a piece that is only in packs costs when it is on the shelf. */
const SHELF_PRICE: Readonly<Record<Rarity4, number>> = { common: 1_200, rare: 4_000, epic: 9_000, legendary: 22_000 };
export const priceOf = (w: WearItem) => (w.pack ? SHELF_PRICE[w.rarity] : w.price);
/** Three pieces a week, the same for everyone: a rare one, an epic one, and a legendary one every third week. */
export function weekShelf(now: number): readonly WearItem[] {
  const week = weekNo(now), rng = (r: Rarity4) => createRng(`shelf:${r}`).shuffle(WEAR.filter((w) => w.pack && w.rarity === r));
  const at = (r: Rarity4, n: number) => rng(r)[((n % rng(r).length) + rng(r).length) % rng(r).length]!;
  return [at('rare', week), at('epic', week), week % 3 === 2 ? at('legendary', Math.floor(week / 3)) : at('rare', week + 7)];
}
/** The first thing bought is within reach of the first day's coins, once. */
export const FIRST_BUY = { id: 'tee-star', price: 250 } as const;
export const DEAL_OFF = 0.4;
/** One piece a day at 40% off, never one of the week's. It goes round everything that is sold. */
export function dayDeal(now: number): { readonly w: WearItem; readonly price: number; readonly was: number } {
  const day = dayNo(now), all = createRng('deals').shuffle(ALL.filter((w) => w.rarity !== 'legendary')), week = new Set(weekShelf(now).map((w) => w.id));
  let i = ((day % all.length) + all.length) % all.length;
  while (week.has(all[i]!.id)) i = (i + 1) % all.length;
  const w = all[i]!, was = priceOf(w);
  return { w, was, price: Math.round((was * (1 - DEAL_OFF)) / 50) * 50 };
}
export const cookable = (owned: ReadonlySet<string>) => packPool(owned).sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity));
