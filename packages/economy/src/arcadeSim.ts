import { createRng, type Difficulty } from '@krazy/game-sdk';
import { WEAR } from './avatar';
import { BREW, familiesAt, openBox, poolOf, pull, pullPrice, POWDER, rarityOf, SHINE, SPARKS_FOR_NIGHT, STOCK_BOXES, WELCOME } from './claw';
import { EVERY, EVERY_TICKETS } from './krazyks';
import { coinsForPuzzle } from './coins';
import { heatLevel } from './heat';
import { DROP_ODDS, DROP_ORDER, DROP_PRIZE } from './drops';
import { FUN, PERKS, prizeFor } from './tickets';
import { HEAT_PLAYERS, simulateHeat, type HeatPlayer } from './heatSim';

/*
 * A month (or more) in the arcade, by the real rules: what comes in, what goes out and where,
 * and how full the shelf gets. `npx tsx packages/economy/scripts/arcade.ts` prints the table.
 */
/** Coins outside the puzzles. The month's journey gives about this much for every eight games, its bank included. */
export const FULL_DAY = 500, STATION = 600, DUEL_WON = 600, DUEL_LOST = 200;
const SEASON_START = Date.UTC(2026, 11, 29);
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
  readonly wear: number;
  /** The day of the tenth different one. */
  readonly firstTen: number | null;
  readonly wonderful: number | null;
  readonly legendary: number | null;
}
/** How well each aims, on average. */
const HAND: Readonly<Record<string, number>> = { מזדמן: 0.62, קבוע: 0.72, פעיל: 0.8 };
/** Fillings of the machine a player meets in a day, and how much of the tries go for a capsule. */
const VISITS: Readonly<Record<string, number>> = { מזדמן: 1, קבוע: 2, פעיל: 3 }, FOR_CAPSULE = 0.22;

/** Tickets from one go, for a fair player. */
export const FUN_AVERAGE = { wheel: 4, shoot: 12, pins: 6 } as const;

export function simulateArcade(p: HeatPlayer, seed: string, days = 30, start = 0): ArcadeRun {
  const rng = createRng(`arcade:${p.name}:${seed}`), rand = () => rng.next();
  const pick = (odds: readonly number[]) => {
    let x = rand();
    const i = odds.findIndex((o) => (x -= o) < 0);
    return i < 0 ? odds.length - 1 : i;
  };
  const heat = simulateHeat(p, seed, days).perDay;
  const spent = { claw: 0, fun: 0, packs: 0, shop: 0, shine: 0 };
  const have = new Set<string>(), shining = new Set<string>();
  let misses = 0, dry = 0;
  const packAll = WEAR.filter((w) => w.pack).length;
  let packLeft = packAll, packsOpened = 0;
  const sold = WEAR.filter((w) => !w.pack && !w.arcade && w.price > 0).map((w) => w.price).sort((a, b) => a - b);
  const perks = PERKS.map((x) => x.tickets).sort((a, b) => a - b);
  // Coins go into four pockets: 48% the claw, 12% the ticket machines, 25% packs, 15% clothes and shine.
  let claw = start, fun = 0, ticketsNow = 0, tickets = 0, chosen = 0, packs = 0, rest = 0;
  let earned = 0, games = 0, powder = 0, pulls = 0, caught = 0, heatSum = 0, done = 0, sparks = 0, wear = 0;
  let firstTen: number | null = null, wonderful: number | null = null, legendary: number | null = null;
  for (let day = 0; day < days; day++) {
    const n = p.games(day);
    let income = 0;
    for (let i = 0; i < n; i++) {
      const daily = rand() < p.daily;
      income += coinsForPuzzle(Math.max(1, 3 - pick(p.marks)), (daily ? 3 : pick(p.levels) + 1) as Difficulty);
    }
    games += income;
    const drop = () => {
      const g = DROP_PRIZE[DROP_ORDER[pick(DROP_ORDER.map((r) => DROP_ODDS[r] / 100))]!];
      income += g.coins;
      (tickets += g.tickets ?? 0), (ticketsNow += g.tickets ?? 0);
      if (g.wear && packLeft > 0) packLeft--, wear++;
    };
    if (n >= 5) (income += FULL_DAY), drop();
    done += n;
    while (done >= 8) (done -= 8), (income += STATION);
    if (rand() < p.duels) {
      const won = rand() < 0.5;
      income += won ? DUEL_WON : DUEL_LOST;
      tickets += won ? 12 : 4, ticketsNow += won ? 12 : 4;
      drop();
    }
    earned += income;
    (claw += income * 0.48), (fun += income * 0.12), (packs += income * 0.25), (rest += income * 0.15);
    while (packs >= PACK.price && packLeft > 0) {
      (packs -= PACK.price), (spent.packs += PACK.price);
      // After the first five, half the places may be a double, by how much is owned already.
      const fresh = packsOpened++ < 5 ? PACK.count : PACK.count * (1 - 0.5 * (1 - packLeft / packAll));
      (wear += Math.min(fresh, packLeft)), (packLeft -= fresh);
    }
    if (packLeft <= 0) (rest += packs), (packs = 0);
    while (sold.length && rest >= sold[0]!) (rest -= sold[0]!), (spent.shop += sold.shift()!), wear++;

    heatSum += heat[day] ?? 0;
    const level = heatLevel(heatSum).level;
    const pool = poolOf(familiesAt(level, SEASON_START + day * 86_400_000));
    let stock = STOCK_BOXES * (VISITS[p.name] ?? 2);
    let free = n > 0 ? (pulls ? 1 : WELCOME) : 0, today = 0, hit = false;
    for (;;) {
      const more = stock > 0 && pool.some((k) => !have.has(k));
      if (!free && (!more || claw < pullPrice(misses))) break;
      if (free) free--;
      else (claw -= pullPrice(misses)), (spent.claw += pullPrice(misses));
      if (!today++) sparks++;
      const capsule = packLeft > 0 && pulls > 0 && rand() < FOR_CAPSULE;
      const aim = Math.max(0, Math.min(1, (HAND[p.name] ?? 0.7) + (rand() - 0.5) * 0.9));
      pulls++;
      if (pull(capsule ? 'rare' : 'box', aim, misses, pulls === 1) !== 'hold') {
        misses++;
        continue;
      }
      misses = 0;
      caught++;
      if (!hit) (hit = true), sparks++;
      if (capsule) {
        packLeft--, wear++;
        continue;
      }
      stock--;
      const target = openBox(pool, have, dry, rand), r = rarityOf(Number(target.split(':')[1]));
      dry = r === 'wonderful' ? 0 : dry + 1;
      if (have.has(target)) powder += POWDER[r];
      else have.add(target), have.size % EVERY === 0 && (ticketsNow += EVERY_TICKETS);
      if (r === 'wonderful') wonderful ??= day + 1;
      const lack = pool.filter((k) => !have.has(k)).map((k) => ({ k, cost: BREW[rarityOf(Number(k.split(':')[1]))] })).sort((x, y) => y.cost - x.cost).find((x) => x.cost <= powder);
      if (lack) (powder -= lack.cost), have.add(lack.k);
      if (have.size >= 10) firstTen ??= day + 1;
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
      const wish = pool.flatMap((k) => (have.has(k) || rarityOf(Number(k.split(':')[1])) === 'common' ? [] : [{ k, price: prizeFor(Number(k.split(':')[1])) }])).sort((a, b) => b.price - a.price).find((x) => x.price <= ticketsNow);
      if (wish) (ticketsNow -= wish.price), have.add(wish.k), chosen++, (bought = true);
      else if (perks.length && ticketsNow >= perks[0]! * 1.5) (ticketsNow -= perks.shift()!), (bought = true);
    }
    if (sparks >= SPARKS_FOR_NIGHT) (sparks -= SPARKS_FOR_NIGHT), (legendary ??= day + 1);
    // With everyone here, or clothes all bought, what is left makes them shine.
    for (const key of have) {
      const price = SHINE[rarityOf(Number(key.split(':')[1]))], full = pool.every((k) => have.has(k));
      const purse = (sold.length ? 0 : rest) + (full ? claw : 0);
      if (shining.has(key) || purse < price) continue;
      const fromRest = Math.min(sold.length ? 0 : rest, price);
      (rest -= fromRest), (claw -= price - fromRest), (spent.shine += price), shining.add(key);
    }
  }
  return { earned, games, spent, left: claw + fun + packs + rest, tickets, chosen, pulls, caught, dolls: have.size, wear, firstTen, wonderful, legendary };
}
export const ARCADE_PLAYERS = HEAT_PLAYERS;
