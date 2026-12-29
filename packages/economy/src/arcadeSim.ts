import { createRng, type Difficulty } from '@krazy/game-sdk';
import { WEAR } from './avatar';
import { BREW, HALLS, openBox, pull, pullPrice, POWDER, rarityOf, SEASON_DAYS, SEASONS, SET, SHINE, SPARKS_FOR_NIGHT, STOCK_BOXES, WELCOME } from './claw';
import { coinsForPuzzle } from './coins';
import { heatLevel } from './heat';
import { FUN, PERKS, prizeFor } from './tickets';
import { HEAT_PLAYERS, simulateHeat, type HeatPlayer } from './heatSim';

/*
 * A month (or more) in the arcade, by the real rules: what comes in, what goes out and where,
 * and how full the shelf gets. `npx tsx packages/economy/scripts/arcade.ts` prints the table.
 */
/** Coins outside the puzzles. A station of the trail comes in a later stage. */
export const FULL_DAY = 500, STATION = 800, DUEL_WON = 600, DUEL_LOST = 200;
const PACK = { price: 4_500, count: 3 };

export interface ArcadeRun {
  readonly earned: number;
  readonly games: number;
  readonly spent: { readonly claw: number; readonly fun: number; readonly packs: number; readonly shop: number; readonly shine: number };
  readonly left: number;
  /** Tickets won, and Krazyks chosen with them at the counter. */
  readonly tickets: number;
  readonly chosen: number;
  readonly pulls: number;
  readonly caught: number;
  readonly dolls: number;
  readonly sets: number;
  readonly wear: number;
  readonly firstSet: number | null;
  readonly wonderful: number | null;
  readonly legendary: number | null;
}
/** How well each aims, on average. */
const HAND: Readonly<Record<string, number>> = { מזדמן: 0.62, קבוע: 0.72, פעיל: 0.8 };
/** Fillings of the machine a player meets in a day, and how much of the tries go for a capsule. */
const VISITS: Readonly<Record<string, number>> = { מזדמן: 1, קבוע: 2, פעיל: 3 }, FOR_CAPSULE = 0.22;

/** Tickets from one go, for a fair player. */
export const FUN_AVERAGE = { wheel: 4, shoot: 12, pins: 12 } as const;

export function simulateArcade(p: HeatPlayer, seed: string, days = 30, start = 0): ArcadeRun {
  const rng = createRng(`arcade:${p.name}:${seed}`), rand = () => rng.next();
  const pick = (odds: readonly number[]) => {
    let x = rand();
    const i = odds.findIndex((o) => (x -= o) < 0);
    return i < 0 ? odds.length - 1 : i;
  };
  const heat = simulateHeat(p, seed, days).perDay;
  const spent = { claw: 0, fun: 0, packs: 0, shop: 0, shine: 0 };
  const have = new Map<string, Set<number>>(), shining = new Set<string>(), misses = new Map<string, number>(), dry = new Map<string, number>();
  let packLeft = WEAR.filter((w) => w.pack).length;
  const sold = WEAR.filter((w) => !w.pack && !w.arcade && w.price > 0).map((w) => w.price).sort((a, b) => a - b);
  const perks = PERKS.map((x) => x.tickets).sort((a, b) => a - b);
  // Coins go into four pockets: 48% the claw, 12% the ticket machines, 25% packs, 15% clothes and shine.
  let claw = start, fun = 0, ticketsNow = 0, tickets = 0, chosen = 0, packs = 0, rest = 0;
  let earned = 0, games = 0, powder = 0, pulls = 0, caught = 0, heatSum = 0, done = 0, sparks = 0, wear = 0;
  let firstSet: number | null = null, wonderful: number | null = null, legendary: number | null = null;
  for (let day = 0; day < days; day++) {
    const n = p.games(day);
    let income = 0;
    for (let i = 0; i < n; i++) {
      const daily = rand() < p.daily;
      income += coinsForPuzzle(Math.max(1, 3 - pick(p.marks)), (daily ? 3 : pick(p.levels) + 1) as Difficulty);
    }
    games += income;
    if (n >= 5) income += FULL_DAY;
    done += n;
    while (done >= 8) (done -= 8), (income += STATION);
    if (rand() < p.duels) {
      const won = rand() < 0.5;
      income += won ? DUEL_WON : DUEL_LOST;
      tickets += won ? 12 : 4, ticketsNow += won ? 12 : 4;
    }
    earned += income;
    (claw += income * 0.48), (fun += income * 0.12), (packs += income * 0.25), (rest += income * 0.15);
    while (packs >= PACK.price && packLeft > 0) (packs -= PACK.price), (spent.packs += PACK.price), (wear += Math.min(PACK.count, packLeft)), (packLeft -= PACK.count);
    if (packLeft <= 0) (rest += packs), (packs = 0);
    while (sold.length && rest >= sold[0]!) (rest -= sold[0]!), (spent.shop += sold.shift()!), wear++;

    heatSum += heat[day] ?? 0;
    const level = heatLevel(heatSum).level;
    const machines = [SEASONS[Math.floor(day / SEASON_DAYS) % SEASONS.length]!, ...HALLS.filter((h) => h.level <= level).flatMap((h) => h.machines)];
    const stock = new Map(machines.map((x) => [x, STOCK_BOXES * (VISITS[p.name] ?? 2)]));
    let free = n > 0 ? (pulls ? 1 : WELCOME) : 0, today = 0, hit = false;
    for (;;) {
      // With everything full, the free try still goes in, for the spark.
      const m = machines.find((x) => stock.get(x)! > 0 && SET.some((_, i) => !have.get(x)?.has(i))) ?? (free ? machines[0] : undefined);
      if (!m || (!free && claw < pullPrice(m))) break;
      if (free) free--;
      else (claw -= pullPrice(m)), (spent.claw += pullPrice(m));
      if (!today++) sparks++;
      const mine = have.get(m) ?? new Set<number>();
      have.set(m, mine);
      const capsule = packLeft > 0 && pulls > 0 && rand() < FOR_CAPSULE;
      const aim = Math.max(0, Math.min(1, (HAND[p.name] ?? 0.7) + (rand() - 0.5) * 0.9));
      pulls++;
      if (pull(capsule ? 'rare' : 'box', aim, misses.get(m) ?? 0, pulls === 1) !== 'hold') {
        misses.set(m, (misses.get(m) ?? 0) + 1);
        continue;
      }
      misses.set(m, 0);
      caught++;
      if (capsule) {
        packLeft--, wear++;
        if (!hit) (hit = true), sparks++;
        continue;
      }
      stock.set(m, stock.get(m)! - 1);
      const target = openBox(mine, dry.get(m) ?? 0, rand);
      dry.set(m, SET[target] === 'wonderful' ? 0 : (dry.get(m) ?? 0) + 1);
      if (!hit) (hit = true), sparks++;
      if (mine.has(target)) powder += POWDER[SET[target]!];
      else mine.add(target);
      if (SET[target] === 'wonderful') wonderful ??= day + 1;
      const lack = SET.findIndex((_, i) => !mine.has(i));
      if (lack >= 0 && powder >= BREW[SET[lack]!]) (powder -= BREW[SET[lack]!]), mine.add(lack);
      if (SET.every((_, i) => mine.has(i))) firstSet ??= day + 1;
    }
    // Tickets, by about how well each plays; then whoever is missing, the rarest that can be had.
    for (let i = 0; ; i++) {
      const f = FUN[i % FUN.length]!;
      if (fun < f.price) break;
      const got = Math.round(((FUN_AVERAGE[f.id] * (HAND[p.name] ?? 0.7)) / 0.72) * (0.5 + rand()));
      (fun -= f.price), (spent.fun += f.price), (tickets += got), (ticketsNow += got);
    }
    for (let bought = true; bought; ) {
      bought = false;
      const wish = machines.flatMap((m) => SET.flatMap((r, i) => (r !== 'common' && !have.get(m)?.has(i) ? [{ m, i, price: prizeFor(m, i) }] : []))).sort((a, b) => b.price - a.price).find((x) => x.price <= ticketsNow);
      if (wish) (ticketsNow -= wish.price), have.set(wish.m, (have.get(wish.m) ?? new Set()).add(wish.i)), chosen++, (bought = true);
      else if (perks.length && ticketsNow >= perks[0]! * 1.5) (ticketsNow -= perks.shift()!), (bought = true);
    }
    if (sparks >= SPARKS_FOR_NIGHT) (sparks -= SPARKS_FOR_NIGHT), (legendary ??= day + 1);
    // With every set full, or clothes all bought, what is left makes the dolls shine.
    for (const [m, set] of have)
      for (const i of set) {
        const price = SHINE[rarityOf(i)], key = `${m}:${i}`;
        const full = !machines.some((x) => SET.some((_, j) => !have.get(x)?.has(j)));
        const purse = (sold.length ? 0 : rest) + (full ? claw : 0);
        if (shining.has(key) || purse < price) continue;
        const fromRest = Math.min(sold.length ? 0 : rest, price);
        (rest -= fromRest), (claw -= price - fromRest), (spent.shine += price), shining.add(key);
      }
  }
  const sets = [...have.values()].filter((s) => SET.every((_, i) => s.has(i))).length;
  return { earned, games, spent, left: claw + fun + packs + rest, tickets, chosen, pulls, caught, dolls: [...have.values()].reduce((n, s) => n + s.size, 0), sets, wear, firstSet, wonderful, legendary };
}
export const ARCADE_PLAYERS = HEAT_PLAYERS;
