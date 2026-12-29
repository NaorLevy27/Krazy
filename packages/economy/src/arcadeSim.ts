import { createRng, type Difficulty } from '@krazy/game-sdk';
import { dealPile, HALLS, POWDER, BREW, pull, RARITY_ORDER, SET, type DollRarity } from './claw';
import { coinsForPuzzle } from './coins';
import { HEAT_PLAYERS, simulateHeat, type HeatPlayer } from './heatSim';
import { heatLevel } from './heat';

/*
 * Thirty days in the arcade, by the real rules: what comes in, what goes out, and how full the
 * shelf gets. `npx tsx packages/economy/scripts/arcade.ts` prints the table.
 */
/** Coins outside the puzzles. */
export const FULL_DAY = 500, STATION = 800, DUEL_WON = 600, DUEL_LOST = 200, PACK_PRICE = 2_400;

export interface ArcadeRun {
  readonly earned: { readonly games: number; readonly daily: number; readonly stations: number; readonly duels: number };
  readonly spent: { readonly claw: number; readonly packs: number };
  readonly left: number;
  readonly pulls: number;
  readonly caught: number;
  readonly dolls: number;
  readonly sets: number;
  readonly firstSet: number | null;
  readonly firstLegendary: number | null;
  readonly packs: number;
  /** The longest run of tries with nothing. */
  readonly drought: number;
}

/** How well each aims, on average; and the share of coins that goes to packs. */
const HAND: Readonly<Record<string, number>> = { מזדמן: 0.62, קבוע: 0.72, פעיל: 0.8 };

export function simulateArcade(p: HeatPlayer, seed: string, days = 30, start = 0): ArcadeRun {
  const rng = createRng(`arcade:${p.name}:${seed}`), rand = () => rng.next();
  const pick = (odds: readonly number[]) => {
    let x = rand();
    const i = odds.findIndex((o) => (x -= o) < 0);
    return i < 0 ? odds.length - 1 : i;
  };
  const heat = simulateHeat(p, seed, days).perDay;
  const earned = { games: 0, daily: 0, stations: 0, duels: 0 }, spent = { claw: 0, packs: 0 };
  const have = new Map<string, Set<number>>();
  let coins = start, savings = 0, powder = 0, pulls = 0, caught = 0, packs = 0, misses = 0, drought = 0, total = 0, done = 0;
  let firstSet: number | null = null, firstLegendary: number | null = null;
  for (let day = 0; day < days; day++) {
    const n = p.games(day);
    let income = 0;
    for (let i = 0; i < n; i++) {
      const daily = rand() < p.daily;
      const c = coinsForPuzzle(Math.max(1, 3 - pick(p.marks)), (daily ? 3 : pick(p.levels) + 1) as Difficulty);
      earned.games += c, (income += c);
    }
    if (n >= 5) (earned.daily += FULL_DAY), (income += FULL_DAY);
    // A station of the trail: about one for every eight games.
    done += n;
    while (done >= 8) (done -= 8), (earned.stations += STATION), (income += STATION);
    if (rand() < p.duels) {
      const c = rand() < 0.5 ? DUEL_WON : DUEL_LOST;
      (earned.duels += c), (income += c);
    }
    total += heat[day] ?? 0;
    const level = heatLevel(total).level;
    const machines = HALLS.filter((h) => h.level <= level).flatMap((h) => h.machines.map((id) => ({ id, price: h.price })));
    // A third is put by for packs, the rest goes into the claw.
    savings += Math.round(income / 3), (coins += income - Math.round(income / 3));
    while (savings >= PACK_PRICE) (savings -= PACK_PRICE), (spent.packs += PACK_PRICE), packs++;
    let free = n > 0 ? 1 : 0;
    for (;;) {
      const next = machines.find((x) => (have.get(x.id)?.size ?? 0) < SET.length);
      if (!next || (!free && coins < next.price)) break;
      const m = next.id;
      if (free) free--;
      else (coins -= next.price), (spent.claw += next.price);
      const mine = have.get(m) ?? new Set<number>();
      have.set(m, mine);
      // Goes for something missing, the easiest first; once near a sure catch, for the best.
      const pile = dealPile(rand), missing = pile.filter((i) => !mine.has(i)), from = missing.length ? missing : pile;
      const order = (i: number) => RARITY_ORDER.indexOf(SET[i]!);
      const target = [...from].sort((a, b) => order(a) - order(b))[0]!;
      const aim = Math.max(0, Math.min(1, (HAND[p.name] ?? 0.7) + (rand() - 0.5) * 0.6));
      const r = SET[target] as DollRarity;
      pulls++;
      if (pull(r, aim, misses, rand, pulls === 1) !== 'hold') {
        misses++;
        drought = Math.max(drought, misses);
        continue;
      }
      misses = 0;
      caught++;
      if (mine.has(target)) powder += POWDER[r];
      else mine.add(target);
      if (r === 'legendary') firstLegendary ??= day + 1;
      const lack = SET.findIndex((_, i) => !mine.has(i));
      if (lack >= 0 && powder >= BREW[SET[lack]!]) (powder -= BREW[SET[lack]!]), mine.add(lack);
      if (mine.size === SET.length) firstSet ??= day + 1;
    }
  }
  return { earned, spent, left: coins + savings, pulls, caught, dolls: [...have.values()].reduce((n, s) => n + s.size, 0), sets: [...have.values()].filter((s) => s.size === SET.length).length, firstSet, firstLegendary, packs, drought };
}
export const ARCADE_PLAYERS = HEAT_PLAYERS;
