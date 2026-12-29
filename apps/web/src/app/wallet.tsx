import {
  BREW,
  brewItem,
  SERIES,
  clawItem,
  coinsSpent,
  cityStars,
  COINS_PER_STAR,
  dailyBonus,
  doublesOf,
  funById,
  funItem,
  gaveItem,
  gotItem,
  krazykItem,
  meltItem,
  perkById,
  perkItem,
  prizeFor,
  ticketsOf,
  wonItem,
  FOUNDER_STARS,
  FOUNDER_WEAR,
  HALLS,
  hasKrazyk,
  heatForDuel,
  heatForResults,
  heatLevel,
  heatTotal,
  inCoins,
  LEGEND,
  levelBonus,
  levelStars,
  nightItem,
  openBox,
  openCapsule,
  capsuleItem,
  WELCOME,
  openPack as drawPack,
  PACK_PREFIX,
  PACKS,
  PALETTE_PREFIX,
  paletteById,
  paletteId,
  prizeItemId,
  pull as clawPull,
  pullPrice,
  rarityOf,
  seasonAt,
  SET,
  SHINE,
  shelfOf,
  shineItem,
  SPARKS_FOR_NIGHT,
  STOCK_ID,
  wardrobe,
  wearId,
  type HeatDuel,
  type FunId,
  type HeatEvent,
  type Pull,
  type Shelf,
  type Target,
  type WearItem,
} from '@krazy/economy';
import type { Bonus, Purchase, ResultRecord } from '@krazy/storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { grantAchievementStars } from './achievements';
import { countsForDay, DAILY_COUNT } from './daily';
import { registry } from './games';
import { isBirthday } from './settings';
import { step } from '../online/measure';
import { store } from './store';

export type BuyCheck = { readonly ok: true } | { readonly ok: false; readonly reason: 'owned' | 'unknown' } | { readonly ok: false; readonly reason: 'coins'; readonly missing: number };
/** What came of a try at the claw, or a box from the counter. */
export interface Catch {
  readonly result: Pull;
  readonly machine: string;
  readonly doll: number;
  /** Not had before. */
  readonly fresh: boolean;
  /** This one filled the set. */
  readonly full: boolean;
  /** It was a capsule, with this in it; null when there is nothing left to find, and powder came instead. */
  readonly wear?: WearItem | null;
}

interface Wallet {
  ready: boolean;
  /** Arcade coins, right now. */
  coins: number;
  results: readonly ResultRecord[];
  purchases: readonly Purchase[];
  refresh(): Promise<void>;
  /** Krazyks, sparks, powder: everything the claw machines left behind. */
  shelf: Shelf;
  /** Machines this player may use now, the season's first. */
  machines: readonly string[];
  /** Free tries left today. */
  freePulls: number;
  /** Tickets for the prize counter. */
  tickets: number;
  /** One try: paid and written down before the claw is even up, so a closed app changes nothing. Null when it can't be paid. */
  pull(machine: string, target: Target, grip: number, slot?: number): Promise<Catch | null>;
  /** Spends the sparks: the lights go down, and the glass opens. */
  openNight(machine: string): Promise<boolean>;
  brew(machine: string, i: number): Promise<boolean>;
  prize(machine: string, i: number): Promise<boolean>;
  /** Doubles into powder: `n` of them, never the last one. */
  melt(machine: string, i: number, n?: number): Promise<boolean>;
  /** Writes down a gift, given or got; the gift's id makes it count once. */
  gift(way: 'gave' | 'got', key: string, id: string): Promise<void>;
  /** Pays for a go on a ticket machine. */
  play(fun: FunId): Promise<boolean>;
  /** What a go ended with. */
  won(fun: FunId, tickets: number): Promise<void>;
  /** Prizes that do something, bought at the counter. */
  perks: ReadonlySet<string>;
  buyPerk(id: string): Promise<boolean>;
  shine(machine: string, i: number): Promise<BuyCheck>;
  /** Colour sets bought (the rose one is always there). */
  palettes: ReadonlySet<string>;
  buyPalette(id: string): Promise<BuyCheck>;
  /** Buys a one-off piece of clothing: `itemId` once, for `price`. */
  buyOnce(itemId: string, price: number): Promise<BuyCheck>;
  /** Opens a pack for its price: the pieces found are owned at once. Null when it can't be bought. */
  openPack(packId: string): Promise<readonly WearItem[] | null>;
  /** Ids of every bonus already paid. */
  bonusIds: ReadonlySet<string>;
  /** Pays a one-time bonus, in the stars it was reckoned in: a hundred coins each. */
  claim(id: string, stars: number, reason: 'duel'): Promise<boolean>;
  /** Heat (חריפות): every event, and their sum. Only goes up. */
  heat: { readonly events: readonly HeatEvent[]; readonly total: number };
  /** Writes down matches that are over. `rivalHeat` is unknown for ones from long ago. */
  heatDuels(duels: readonly (Omit<HeatDuel, 'gap'> & { rivalHeat: number | null })[]): Promise<void>;
  /** Titles just reached and not celebrated yet; `past` when worked out from games played before. */
  levelUp: LevelUp | null;
  celebrated(): void;
  /** Every coin ever earned; never goes down. */
  lifetime: number;
  /** The latest spend, for the "−N" that leaves the counter. */
  spent: { amount: number; at: number } | null;
  /** What came back from the city: coins from buildings, from wood and stone, and the founder's jacket. */
  city: { readonly coins: number; readonly stock: number; readonly founder: boolean };
}

export interface LevelUp {
  readonly level: number;
  readonly stars: number;
  readonly past: boolean;
  /** A new title, and not only a new level. */
  readonly title: boolean;
}

const categoryOf = (game: string) => (registry.has(game) ? registry.get(game).meta.category : undefined);

/** One at a time: two games ending together never work out the same day twice. */
let heatQueue: Promise<LevelUp | null> = Promise.resolve(null);
/** Writes the heat of whatever has none yet, and pays each new level its stars, once. */
function settleHeat(more?: (have: readonly HeatEvent[]) => HeatEvent[]): Promise<LevelUp | null> {
  const run = async (): Promise<LevelUp | null> => {
    const [results, have, bonuses, begun] = await Promise.all([store.results(), store.heat() as Promise<unknown> as Promise<HeatEvent[]>, store.bonuses(), store.seen('heat:start')]);
    const games = heatForResults(results, have, categoryOf);
    const all = [...have, ...games];
    const extra = more?.(all) ?? [];
    await store.addHeat([...games, ...extra]);
    if (!begun) await store.markSeen('heat:start');
    const before = heatLevel(heatTotal(have)).rank;
    const { level, rank } = heatLevel(heatTotal([...all, ...extra]));
    const paid = new Set(bonuses.map((b) => b.id));
    let stars = 0;
    for (let l = 2; l <= level; l++) {
      if (paid.has(levelBonus(l))) continue;
      await store.addBonus({ id: levelBonus(l), stars: levelStars(l), at: Date.now(), reason: 'heat' });
      stars += levelStars(l);
    }
    return stars ? { level, stars, past: !begun && games.length > 1, title: rank > before } : null;
  };
  return (heatQueue = heatQueue.then(run, run));
}

/** The free tries of a newcomer, and then those of the day. */
const freeLeft = (s: Shelf, aDay: number) => (s.freeEver < WELCOME ? WELCOME - s.freeEver : Math.max(0, aDay - s.freeUsed));

const WalletContext = createContext<Wallet | null>(null);

/** The hosted preview starts with coins so the arcade can be tried right away. Never in the real app. */
const PREVIEW_COINS = import.meta.env.VITE_PREVIEW ? 15_000 : 0;

const newId = (itemId: string, at: number) => `${itemId}:${at.toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** One source of truth for coins, what they bought, and heat. */
export function WalletProvider({ children }: { children: ReactNode }) {
  const [results, setResults] = useState<ResultRecord[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [bonuses, setBonuses] = useState<Bonus[]>([]);
  const [heatEvents, setHeatEvents] = useState<HeatEvent[]>([]);
  const [levelUp, setLevelUp] = useState<LevelUp | null>(null);
  const [ready, setReady] = useState(false);
  const [spent, setSpent] = useState<{ amount: number; at: number } | null>(null);
  // The balance and the list as of this instant: rapid taps can't spend the same coin twice.
  const live = useRef(0);
  const list = useRef<Purchase[]>([]);

  const refresh = useCallback(async () => {
    const reached = await settleHeat().catch(() => null);
    if (reached?.title || reached?.past) setLevelUp(reached);
    const [r, p, b, h] = await Promise.all([store.results(), store.purchases(), store.bonuses(), store.heat()]);
    setHeatEvents(h as unknown as HeatEvent[]);
    setResults(r);
    list.current = p;
    setPurchases(p);
    setBonuses(b);
    setReady(true);
  }, []);
  useEffect(() => {
    // Achievements reached before they paid get their coins now, once.
    void grantAchievementStars().then(refresh, refresh);
  }, [refresh]);

  const lifetime = useMemo(() => {
    const rows = results.map((r) => ({ seed: r.seed, gameId: r.gameId, solved: r.result.solved, stars: r.stars ?? 0 }));
    return (rows.reduce((n, r) => n + r.stars, 0) + dailyBonus(rows, DAILY_COUNT, countsForDay)) * COINS_PER_STAR + bonuses.reduce((n, b) => n + inCoins(b), 0);
  }, [results, bonuses]);
  const coins = useMemo(() => lifetime - coinsSpent(purchases) + PREVIEW_COINS, [lifetime, purchases]);
  live.current = coins;

  /** Writes purchases down, in order. The coins go at once; the save follows. */
  const add = useCallback(async (...all: Purchase[]) => {
    const cost = all.reduce((n, p) => n + (p.coins ?? 0), 0);
    list.current = [...list.current, ...all];
    setPurchases(list.current);
    live.current -= cost;
    if (cost) setSpent({ amount: cost, at: Date.now() });
    for (const p of all) await store.addPurchase(p);
  }, []);
  const thing = (itemId: string, price: number, at = Date.now(), id = newId(itemId, at)): Purchase => ({ id, itemId, price: 0, coins: price, at });

  /* ---------- the arcade ---------- */

  const shelf = useMemo(() => shelfOf(purchases), [purchases]);
  const level = heatLevel(heatTotal(heatEvents)).level;
  const machines = useMemo(() => [seasonAt(Date.now()).id, ...HALLS.filter((h) => h.level <= level).flatMap((h) => h.machines)], [level]);
  const freeADay = isBirthday() ? 3 : 1;
  const freePulls = freeLeft(shelf, freeADay);
  const tickets = useMemo(() => ticketsOf(purchases, heatEvents), [purchases, heatEvents]);
  const purse = useRef(0);
  purse.current = tickets;

  const pull = useCallback(
    async (machine: string, target: Target, grip: number, slot = 0): Promise<Catch | null> => {
      const s = shelfOf(list.current);
      const night = s.night?.machine === machine;
      const free = !night && freeLeft(s, freeADay) > 0;
      const price = night || free ? 0 : pullPrice(machine);
      if (live.current < price) return null;
      step('pull');
      const at = Date.now(), first = !s.pulls && !night;
      const result = clawPull(target, grip, night ? s.night!.misses : (s.misses.get(machine) ?? 0), first);
      const caught = result === 'hold';
      const paid = thing(clawItem(machine, result, night ? 'night' : free ? 'free' : ''), price, at);
      if (caught && target !== 'box' && target !== 'gold') {
        const wear = openCapsule(target, wardrobe(list.current), Math.random);
        await add(paid, thing(capsuleItem(machine, slot), 0, at + 1), ...(wear ? [thing(wearId(wear.id), 0, at + 2, wearId(wear.id))] : []));
        return { result, machine, doll: 0, fresh: true, full: false, wear };
      }
      // Who is in the box is settled now, and seen only when it opens.
      const mine = new Set(SET.flatMap((_, i) => (hasKrazyk(s, machine, i) ? [i] : [])));
      const doll = night ? LEGEND : openBox(mine, s.dry.get(machine) ?? 0, Math.random);
      await add(paid, ...(caught ? [thing(krazykItem(machine, doll), 0, at + 1)] : []));
      const after = shelfOf(list.current);
      return { result, machine, doll, fresh: caught && !hasKrazyk(s, machine, doll), full: caught && !hasKrazyk(s, machine, 6) && hasKrazyk(after, machine, 6) };
    },
    [add, freeADay],
  );
  const openNight = useCallback(
    async (machine: string) => {
      const s = shelfOf(list.current);
      if (s.night || s.sparks < SPARKS_FOR_NIGHT || hasKrazyk(s, machine, LEGEND)) return false;
      await add(thing(nightItem(machine), 0));
      return true;
    },
    [add],
  );
  const brew = useCallback(
    async (machine: string, i: number) => {
      const s = shelfOf(list.current);
      if (hasKrazyk(s, machine, i) || s.powder < BREW[rarityOf(i)]) return false;
      await add(thing(brewItem(machine, i), 0));
      return true;
    },
    [add],
  );
  const prize = useCallback(
    async (machine: string, i: number) => {
      if (hasKrazyk(shelfOf(list.current), machine, i) || purse.current < prizeFor(machine, i)) return false;
      purse.current -= prizeFor(machine, i);
      await add(thing(prizeItemId(machine, i), 0));
      return true;
    },
    [add],
  );
  const melt = useCallback(
    async (machine: string, i: number, n = 1) => {
      if (doublesOf(shelfOf(list.current), machine, i) < n) return false;
      const at = Date.now();
      await add(...Array.from({ length: n }, (_, k) => thing(meltItem(machine, i), 0, at + k)));
      return true;
    },
    [add],
  );
  const gift = useCallback(
    async (way: 'gave' | 'got', key: string, id: string) => {
      const item = way === 'gave' ? gaveItem(key, id) : gotItem(key, id);
      // Its own id: the same gift from two phones is one record.
      if (!list.current.some((p) => p.itemId === item)) await add(thing(item, 0, Date.now(), item));
    },
    [add],
  );
  const play = useCallback(
    async (fun: FunId) => {
      const price = funById(fun)!.price;
      if (live.current < price) return false;
      await add(thing(funItem(fun), price));
      return true;
    },
    [add],
  );
  const won = useCallback((fun: FunId, n: number) => (n > 0 ? add(thing(wonItem(fun, n), 0)) : Promise.resolve()), [add]);
  const perks = useMemo(() => new Set(purchases.filter((p) => p.itemId.startsWith('perk:')).map((p) => p.itemId.slice(5))), [purchases]);
  const buyPerk = useCallback(
    async (id: string) => {
      const p = perkById(id);
      if (!p || purse.current < p.tickets || list.current.some((x) => x.itemId === perkItem(id))) return false;
      purse.current -= p.tickets;
      await add(thing(perkItem(id), 0, Date.now(), perkItem(id)));
      return true;
    },
    [add],
  );

  /* ---------- clothes and colours ---------- */

  const buyOnce = useCallback(
    async (itemId: string, price: number): Promise<BuyCheck> => {
      if (list.current.some((p) => p.itemId === itemId)) return { ok: false, reason: 'owned' };
      if (live.current < price) return { ok: false, reason: 'coins', missing: price - live.current };
      await add(thing(itemId, price, Date.now(), itemId));
      return { ok: true };
    },
    [add],
  );
  const shine = useCallback((machine: string, i: number) => buyOnce(shineItem(machine, i), SHINE[rarityOf(i)]), [buyOnce]);
  const palettes = useMemo(() => new Set(['rose', ...purchases.filter((p) => p.itemId.startsWith(PALETTE_PREFIX)).map((p) => p.itemId.slice(PALETTE_PREFIX.length))]), [purchases]);
  const buyPalette = useCallback(
    async (id: string): Promise<BuyCheck> => {
      const pal = paletteById(id);
      return pal ? buyOnce(paletteId(id), pal.price) : { ok: false, reason: 'unknown' };
    },
    [buyOnce],
  );
  const openPack = useCallback(
    async (packId: string): Promise<readonly WearItem[] | null> => {
      const pack = PACKS.find((p) => p.id === packId);
      if (!pack || live.current < pack.price) return null;
      const got = drawPack(pack, wardrobe(list.current), Math.random);
      if (!got.length) return null;
      const at = Date.now();
      // The finds first, the price last: a phone that dies half way never pays for nothing.
      await add(...got.map((w) => thing(wearId(w.id), 0, at, wearId(w.id))), thing(`${PACK_PREFIX}${pack.id}`, pack.price, at));
      return got;
    },
    [add],
  );

  const bonusIds = useMemo(() => new Set(bonuses.map((b) => b.id)), [bonuses]);
  const claim = useCallback(
    async (id: string, stars: number, reason: 'duel') => {
      if (bonusIds.has(id)) return false;
      const bonus: Bonus = { id, stars, at: Date.now(), reason };
      setBonuses((bs) => [...bs, bonus]);
      live.current += stars * COINS_PER_STAR;
      await store.addBonus(bonus);
      return true;
    },
    [bonusIds],
  );

  const heat = useMemo(() => ({ events: heatEvents, total: heatTotal(heatEvents) }), [heatEvents]);
  const heatDuels = useCallback<Wallet['heatDuels']>(
    async (duels) => {
      const reached = await settleHeat((have) => {
        const out: HeatEvent[] = [];
        for (const { rivalHeat, ...d } of [...duels].sort((a, b) => a.at - b.at)) {
          const all = [...have, ...out];
          if (all.some((e) => e.id === d.id)) continue;
          const gap = rivalHeat === null ? 0 : heatLevel(rivalHeat).rank - heatLevel(heatTotal(all)).rank;
          out.push(heatForDuel({ ...d, gap }, all, categoryOf));
        }
        return out;
      });
      if (reached?.title || reached?.past) setLevelUp(reached);
      await refresh();
    },
    [refresh],
  );
  const celebrated = useCallback(() => setLevelUp(null), []);

  /* ---------- what the city left ---------- */

  const city = useMemo(() => {
    const stars = cityStars(purchases);
    return { coins: stars * COINS_PER_STAR, stock: bonuses.find((b) => b.id === STOCK_ID)?.coins ?? 0, founder: stars >= FOUNDER_STARS };
  }, [purchases, bonuses]);
  useEffect(() => {
    if (ready && city.founder && !purchases.some((p) => p.itemId === wearId(FOUNDER_WEAR))) void add(thing(wearId(FOUNDER_WEAR), 0, Date.now(), wearId(FOUNDER_WEAR)));
  }, [ready, city.founder, purchases, add]);

  const value = useMemo(
    () => ({ ready, coins, results, purchases, refresh, shelf, machines, freePulls, tickets, pull, openNight, brew, prize, melt, gift, play, won, perks, buyPerk, shine, palettes, buyPalette, buyOnce, openPack, bonusIds, claim, heat, heatDuels, levelUp, celebrated, lifetime, spent, city }),
    [ready, coins, results, purchases, refresh, shelf, machines, freePulls, tickets, pull, openNight, brew, prize, melt, gift, play, won, perks, buyPerk, shine, palettes, buyPalette, buyOnce, openPack, bonusIds, claim, heat, heatDuels, levelUp, celebrated, lifetime, spent, city],
  );
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): Wallet {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet outside WalletProvider');
  return ctx;
}
/** Every Krazyk there is, for "12 of 96". */
export const ALL_KRAZYKS = SERIES.reduce((n, m) => n + m.krazyks.length, 0);
