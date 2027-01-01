import type { Bought } from './claw';

/*
 * There were small characters once, caught in boxes, kept on a shelf and taken along. They are gone
 * from the game, and nobody lost by it: whatever a player had comes back once, as coins and
 * tickets by how rare each was, with everything that was paid for them. The old records stay as they
 * were, and this is the only place that still reads them.
 */
type Rank = 'common' | 'rare' | 'epic' | 'legendary';
const RANKS: readonly Rank[] = ['common', 'common', 'rare', 'rare', 'epic', 'legendary', 'epic'];
/** Seven to a family, and from the eighth on the legendary ones and the guests. */
const rankOf = (i: number): Rank => RANKS[i] ?? 'legendary';
export const WORTH: Readonly<Record<Rank, readonly [coins: number, tickets: number]>> = { common: [300, 5], rare: [800, 15], epic: [2_500, 40], legendary: [8_000, 100] };
const FAMILIES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 'winter', 'carnival', 'spring', 'summer'];
/** For a few hours a full family of six brought its seventh. Whoever got one so has it. */
const ONE_HEAP = Date.UTC(2026, 11, 29, 18, 30);
/** Chili powder, which bought clothes, in tickets at the same worth. */
export const POWDER_A_TICKET = 1.15;
const POWDER = { common: 5, rare: 12, epic: 30, wonderful: 70 }, BREW = { common: 40, rare: 110, epic: 300, wonderful: 800 };
const powderRank = (i: number) => (i === 5 ? 'wonderful' : i === 6 ? 'epic' : i > 6 ? null : (RANKS[i] as 'common' | 'rare' | 'epic'));
/** Tricks for the one that came along, at the counter. */
const TRICKS: Readonly<Record<string, number>> = { flip: 80, bubbles: 130, dance: 180 };

export interface Farewell {
  /** How many there were, the same one twice counted twice. */
  readonly n: number;
  readonly coins: number;
  readonly tickets: number;
}
export const FAREWELL_ID = 'farewell';
/** `dust`: the powder that games gave. Null when there was nothing. */
export function farewellOf(purchases: readonly (Bought & { readonly coins?: number })[], dust = 0): Farewell | null {
  const count = new Map<string, number>(), early = new Set<string>(), shining = new Map<string, number>(), once = new Set<string>();
  let powder = dust, paid = 0, tickets = 0;
  for (const p of [...purchases].sort((a, b) => a.at - b.at)) {
    const [kind, series, what] = p.itemId.split(':') as [string, string, string], key = `${series}:${what}`, i = Number(what), r = powderRank(i);
    if (kind === 'dust') powder += Number(series) || 0;
    else if (kind === 'cook') powder -= Number(what) || 0;
    else if (kind === 'meal' || kind === 'treat' || kind === 'grow') paid += p.coins ?? 0;
    else if (kind === 'perk' && !p.coins) tickets += TRICKS[series] ?? 0;
    else if (kind === 'shine') shining.set(key, (shining.get(key) ?? 0) + (p.coins ?? 0));
    else if (['krazyk', 'brew', 'prize', 'melt', 'gave', 'got'].includes(kind) && Number.isInteger(i)) {
      if (kind === 'gave' || kind === 'got') {
        if (once.has(p.itemId)) continue;
        once.add(p.itemId);
      }
      const out = kind === 'melt' || kind === 'gave';
      if (kind === 'brew' && r) powder -= BREW[r];
      if (kind === 'melt' && r) powder += POWDER[r];
      count.set(key, (count.get(key) ?? 0) + (out ? -1 : 1));
      if (!out && p.at < ONE_HEAP) early.add(key);
    }
  }
  for (const f of FAMILIES) if (!((count.get(`${f}:6`) ?? 0) > 0) && [0, 1, 2, 3, 4, 5].every((i) => early.has(`${f}:${i}`))) count.set(`${f}:6`, 1);
  let n = 0, coins = paid;
  for (const [key, many] of count) {
    if (many <= 0) continue;
    const [c, t] = WORTH[rankOf(Number(key.split(':')[1]))];
    n += many;
    // One that shone counts twice, and never for less than what the shine cost.
    coins += c * many + (shining.has(key) ? Math.max(c, shining.get(key)!) : 0);
    tickets += t * many + (shining.has(key) ? t : 0);
    shining.delete(key);
  }
  coins += [...shining.values()].reduce((a, b) => a + b, 0);
  tickets += Math.ceil(Math.round((Math.max(0, powder) / POWDER_A_TICKET) * 100) / 100);
  return n || coins || tickets ? { n, coins, tickets } : null;
}
/** What one that a friend sent before, and that came after, is worth. */
export const lateWorth = (key: string) => WORTH[rankOf(Number(key.split(':')[1]))];
