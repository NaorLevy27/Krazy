import {
  BREW,
  brewItem,
  GUESTS,
  SERIES,
  SKIP_PRICE,
  skipItem,
  storyBonus,
  storyPrizes,
  storyState,
  type StoryState,
  clawItem,
  coinsSpent,
  cityStars,
  COINS_PER_STAR,
  dailyBonus,
  doublesOf,
  drawGood,
  funById,
  GOOD_IN,
  roomItem,
  tixItem,
  type RoomGood,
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
  familiesAt,
  legendsLeft,
  NIGHT_ITEM,
  poolOf,
  pullPrice,
  readKrazyk,
  hasKrazyk,
  heatForDuel,
  heatForResults,
  heatLevel,
  heatTotal,
  inCoins,
  LEGEND,
  levelBonus,
  levelStars,
  openBox,
  openCapsule,
  capsuleItem,
  WELCOME,
  openPack as drawPack,
  packById,
  packItem,
  packsSoFar,
  rollPack,
  themeAt,
  COOK,
  cookItem,
  dustItem,
  PACKS,
  PALETTE_PREFIX,
  paletteById,
  paletteId,
  prizeItemId,
  pull as clawPull,
  rarityOf,
  SHINE,
  shelfOf,
  shineItem,
  SPARKS_FOR_NIGHT,
  STOCK_ID,
  wardrobe,
  wearById,
  wearId,
  dayRow,
  doesAsMuchAs,
  palGift,
  palGiftId,
  palMendItem,
  DROP_PRIZE,
  dropsWaiting,
  BANK_COINS,
  bankId,
  BOX_PRIZE,
  boxId,
  FREEZE,
  gameDust,
  nodeId,
  swapItem,
  tourAt,
  tourNode,
  toursBefore,
  tourState,
  type Slot,
  type TourPrize,
  type TourState,
  MEND_PREFIX,
  mendPrice,
  rollDrop,
  type DayRow,
  type DropRarity,
  type Found,
  MASTERY,
  masteries,
  masteryBonus,
  type Mastered,
  type MasteryStep,
  type HeatDuel,
  type FunId,
  type HeatEvent,
  type Pull,
  type Shelf,
  bondAt,
  findsOf,
  GROW_PRICE,
  growItem,
  MEAL_PRICE,
  mealItem,
  MEALS,
  mealsOn,
  pointsOf,
  favourite,
  type Find,
  type SnackId,
  withItem,
  type Target,
  type WearItem,
} from '@krazy/economy';
import { createRng, localDay } from '@krazy/game-sdk';
import type { Bonus, Purchase, ResultRecord } from '@krazy/storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { grantAchievementStars } from './achievements';
import { useBuddyKey } from './avatar';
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
  /** It was a capsule, with this in it; null when there is nothing left to find, and powder came instead. */
  readonly wear?: WearItem | null;
  /** Or a piece for the player's own arcade. */
  readonly piece?: RoomGood;
}

export interface Wallet {
  ready: boolean;
  /** Arcade coins, right now. */
  coins: number;
  results: readonly ResultRecord[];
  purchases: readonly Purchase[];
  refresh(): Promise<void>;
  /** Krazyks, sparks, powder: everything the claw machines left behind. */
  shelf: Shelf;
  /** Everyone who may be in a box now, as "s1:3"; and the families they are kept in. */
  pool: readonly string[];
  families: readonly string[];
  /** Free tries left today. */
  freePulls: number;
  /** Tickets for the prize counter. */
  tickets: number;
  /** One try: paid and written down before the claw is even up, so a closed app changes nothing. Null when it can't be paid. */
  pull(target: Target, grip: number, slot?: number): Promise<Catch | null>;
  /** Spends the sparks: the lights go down, and the glass opens. */
  openNight(): Promise<boolean>;
  brew(machine: string, i: number): Promise<boolean>;
  prize(machine: string, i: number): Promise<boolean>;
  /** Doubles into powder: `n` of them, never the last one. */
  melt(machine: string, i: number, n?: number): Promise<boolean>;
  /** Food for a Krazyk, a few times a day. Says whether it was its favourite; null when it can't be. */
  feed(key: string, snack: SnackId): Promise<'fed' | 'loved' | null>;
  /** Straight to the next step of friendship, for coins. */
  grow(key: string): Promise<boolean>;
  /** How close each Krazyk is. */
  points: ReadonlyMap<string, number>;
  /** What they found in the garden today and nobody took yet. */
  finds: readonly Find[];
  takeFind(id: string): Promise<Gift | null>;
  /** Something small, once by its id. */
  present(id: string, coins: number): Promise<Gift | null>;
  /** They played together today. */
  playedWith(key: string): void;
  /** Writes down a gift, given or got; the gift's id makes it count once. */
  gift(way: 'gave' | 'got', key: string, id: string): Promise<void>;
  /** Pays for a go on a ticket machine. */
  play(fun: FunId): Promise<boolean>;
  /** What a go ended with. */
  won(fun: FunId, tickets: number): Promise<void>;
  /** Prizes that do something, bought at the counter. */
  perks: ReadonlySet<string>;
  buyPerk(id: string): Promise<boolean>;
  /** Something for the arcade, or a song, for tickets at the counter. */
  takeForTickets(itemId: string, price: number): Promise<boolean>;
  shine(machine: string, i: number): Promise<BuyCheck>;
  /** Colour sets bought (the rose one is always there). */
  palettes: ReadonlySet<string>;
  buyPalette(id: string): Promise<BuyCheck>;
  /** Buys a one-off piece of clothing: `itemId` once, for `price`. */
  buyOnce(itemId: string, price: number): Promise<BuyCheck>;
  /** Opens a pack for its price: the pieces found are owned at once. Null when it can't be bought. */
  openPack(packId: string, wish: string | null): Promise<readonly Found[] | null>;
  /** Makes a missing piece out of chili powder. */
  cook(id: string): Promise<boolean>;
  /** Days in a row, with what covers a missed one. */
  row: DayRow;
  /** Mends a row that just broke. */
  mend(): Promise<boolean>;
  /** The companion mends it, once a month, for nothing. */
  palMend: (() => Promise<void>) | null;
  /** What the companion brought today; until told. */
  brought: Gift | null;
  broughtTold(): void;
  /** Where the player is on a month's journey. */
  tour(id: string): TourState;
  /** Takes every plain prize that waits, and of a node with a choice only the one picked. */
  takeTour(id: string, pick?: { readonly step: number; readonly option: number }): Promise<Gift | null>;
  /** One of the day's tasks for another; once a day, and free. */
  swapTask(slot: Slot): Promise<void>;
  /** The journey: where the player stands, and what its last stations gave until it was told. */
  story: StoryState;
  storyGift: Gift | null;
  storyTold(): void;
  /** Round a station that was tried twice, for coins. */
  skipStation(chapter: number, station: number): Promise<boolean>;
  /** The week's box, once it is full. */
  takeBox(week: string): Promise<Gift | null>;
  /** Prizes of a month that ended, given by themselves; until told. */
  late: Gift | null;
  lateTold(): void;
  /** How far each game was taken. */
  mastery: ReadonlyMap<string, Mastered>;
  /** Badges just reached, until told. */
  badges: readonly { readonly game: string; readonly step: MasteryStep }[];
  badgesTold(): void;
  /** Drops of heat that wait to be opened. */
  drops: readonly string[];
  openDrop(id: string): Promise<(Gift & { readonly rarity: DropRarity }) | null>;
  /** Ids of every bonus already paid. */
  bonusIds: ReadonlySet<string>;
  /** Everything given outside the games, as it was written down. */
  bonuses: readonly Bonus[];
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

/** What the journey or a drop gave. */
export interface Gift {
  readonly coins: number;
  readonly tickets?: number;
  readonly wear: readonly WearItem[];
  readonly dust?: number;
  /** Someone who comes only here, as "tour:8". */
  readonly krazyks?: readonly string[];
}
/** Instead of a piece, for whoever has them all. */
const ALL_OWNED = 2_000;
/** Two gifts told as one. */
const together = (a: Gift | null, b: Gift | null): Gift | null =>
  a && b ? { coins: a.coins + b.coins, tickets: (a.tickets ?? 0) + (b.tickets ?? 0), dust: (a.dust ?? 0) + (b.dust ?? 0), wear: [...a.wear, ...b.wear], krazyks: [...(a.krazyks ?? []), ...(b.krazyks ?? [])] } : (a ?? b);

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

  // Every finished game leaves a little chili powder.
  const dust = useMemo(() => gameDust(results), [results]);
  const dustNow = useRef(0);
  dustNow.current = dust;
  const shelfNow = useCallback(() => shelfOf(list.current, Date.now(), dustNow.current), []);
  const shelf = useMemo(() => shelfOf(purchases, Date.now(), dust), [purchases, dust]);
  const level = heatLevel(heatTotal(heatEvents)).level;
  const families = useMemo(() => familiesAt(level, Date.now()), [level]);
  const pool = useMemo(() => poolOf(families), [families]);
  const freeADay = isBirthday() ? 3 : 1;
  const freePulls = freeLeft(shelf, freeADay);
  const tickets = useMemo(() => ticketsOf(purchases, heatEvents), [purchases, heatEvents]);
  const purse = useRef(0);
  purse.current = tickets;

  const pull = useCallback(
    async (target: Target, grip: number, slot = 0): Promise<Catch | null> => {
      const s = shelfNow();
      const night = target === 'gold' && s.night !== null;
      const free = !night && freeLeft(s, freeADay) > 0;
      const price = night || free ? 0 : pullPrice(s.misses);
      if (live.current < price) return null;
      // Closed on nothing: no coins, no free try and no miss. Nothing happened.
      if (grip <= 0) return { result: 'air', machine: 's1', doll: 0, fresh: false };
      step('pull');
      const at = Date.now(), first = !s.pulls && !night;
      const result = clawPull(target, grip, night ? s.night!.misses : s.misses, first);
      const caught = result === 'hold';
      const paid = thing(clawItem(result, night ? 'night' : free ? 'free' : ''), price, at);
      if (caught && target !== 'box' && target !== 'gold') {
        const has = new Set(list.current.map((p) => p.itemId)), piece = Math.random() < 1 / GOOD_IN ? drawGood(target, has, Math.random) : null;
        if (piece) {
          await add(paid, thing(capsuleItem(slot), 0, at + 1), thing(roomItem(piece.kind, piece.id), 0, at + 2, roomItem(piece.kind, piece.id)));
          return { result, machine: 's1', doll: 0, fresh: true, wear: null, piece };
        }
        const wear = openCapsule(target, wardrobe(list.current), Math.random);
        await add(paid, thing(capsuleItem(slot), 0, at + 1), ...(wear ? [thing(wearId(wear.id), 0, at + 2, wearId(wear.id))] : []));
        return { result, machine: 's1', doll: 0, fresh: true, wear };
      }
      // Who is in the box is settled now, and seen only when it opens.
      const legends = legendsLeft(s, families), who = night ? `${legends[Math.floor(Math.random() * legends.length)] ?? families[0]!}:${LEGEND}` : openBox(pool, new Set(s.count.keys()), s.dry, Math.random);
      const { series: machine, i: doll } = readKrazyk(who)!;
      await add(paid, ...(caught ? [thing(krazykItem(machine, doll), 0, at + 1)] : []));
      return { result, machine, doll, fresh: caught && !hasKrazyk(s, machine, doll) };
    },
    [add, freeADay, pool, families],
  );
  const openNight = useCallback(
    async () => {
      const s = shelfNow();
      if (s.night || s.sparks < SPARKS_FOR_NIGHT || !legendsLeft(s, families).length) return false;
      await add(thing(NIGHT_ITEM, 0));
      return true;
    },
    [add, families],
  );
  const brew = useCallback(
    async (machine: string, i: number) => {
      const s = shelfNow();
      if (hasKrazyk(s, machine, i) || s.powder < BREW[rarityOf(i)]) return false;
      await add(thing(brewItem(machine, i), 0));
      return true;
    },
    [add],
  );
  const prize = useCallback(
    async (machine: string, i: number) => {
      if (hasKrazyk(shelfNow(), machine, i) || purse.current < prizeFor(i)) return false;
      purse.current -= prizeFor(i);
      await add(thing(prizeItemId(machine, i), 0));
      return true;
    },
    [add],
  );
  const melt = useCallback(
    async (machine: string, i: number, n = 1) => {
      if (doublesOf(shelfNow(), machine, i) < n) return false;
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
  const takeForTickets = useCallback(
    async (itemId: string, price: number) => {
      if (purse.current < price || list.current.some((p) => p.itemId === itemId)) return false;
      purse.current -= price;
      await add(thing(tixItem(price, itemId), 0, Date.now(), `tix:${itemId}`), thing(itemId, 0, Date.now(), itemId));
      return true;
    },
    [add],
  );
  const feed = useCallback(
    async (key: string, snack: SnackId) => {
      const day = localDay(), n = mealsOn(list.current, key, day);
      if (n >= MEALS || !(await buyOnce(mealItem(key, day, n, snack), MEAL_PRICE)).ok) return null;
      return snack === favourite(key) ? 'loved' : 'fed';
    },
    [buyOnce],
  );
  const grow = useCallback(
    async (key: string) => {
      const b = bondAt(pointsOf(list.current).get(key) ?? 0);
      if (!b.next) return false;
      const missing = b.next.at - b.treats;
      return (await buyOnce(growItem(key, b.rank + 1, missing), missing * GROW_PRICE)).ok;
    },
    [buyOnce],
  );
  const points = useMemo(() => pointsOf(purchases), [purchases]);
  const playedWith = useCallback((key: string) => void buyOnce(withItem(key, localDay()), 0), [buyOnce]);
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
    async (packId: string, wish: string | null): Promise<readonly Found[] | null> => {
      const pack = packById(packId);
      if (!pack || live.current < pack.price) return null;
      const got = rollPack(pack, { owned: wardrobe(list.current), wish, theme: themeAt(Date.now()), ...packsSoFar(list.current) }, Math.random);
      if (!got.length) return null;
      const at = Date.now();
      // The finds first, the price last: a phone that dies half way never pays for nothing.
      await add(...got.map((f, i) => (f.dust ? thing(dustItem(f.dust), 0, at + i) : thing(wearId(f.w.id), 0, at, wearId(f.w.id)))), thing(packItem(pack.id, got), pack.price, at));
      return got;
    },
    [add],
  );
  const cook = useCallback(
    async (id: string) => {
      const w = wearById(id);
      if (!w || w.arcade || wardrobe(list.current).has(id) || shelfNow().powder < COOK[w.rarity]) return false;
      const at = Date.now();
      await add(thing(wearId(id), 0, at, wearId(id)), thing(cookItem(w), 0, at, cookItem(w)));
      return true;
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

  /* ---------- the day: a row, a trail, a drop ---------- */

  const row = useMemo(() => dayRow(results.filter((r) => r.result.solved).map((r) => r.finishedAt), purchases), [results, purchases]);
  const mend = useCallback(async () => {
    const m = row.mend;
    if (!m || live.current < mendPrice(m.missed.length)) return false;
    // By the day itself: the same day is never mended twice.
    await add(...m.missed.map((day) => thing(MEND_PREFIX + day, mendPrice(1), Date.now(), MEND_PREFIX + day)));
    return true;
  }, [add, row]);
  const palKey = useBuddyKey(), pal = readKrazyk(palKey);
  const epicPal = pal !== null && hasKrazyk(shelf, pal.series, pal.i) && doesAsMuchAs(pal.i, 'epic');
  const palMendNow = useCallback(async () => {
    const m = row.mend, id = palMendItem(localDay());
    if (!m || list.current.some((p) => p.itemId === id)) return;
    await add(thing(id, 0, Date.now(), id), ...m.missed.map((day) => thing(MEND_PREFIX + day, 0, Date.now(), MEND_PREFIX + day)));
  }, [add, row]);
  const palMend = epicPal && row.mend && !purchases.some((p) => p.itemId === palMendItem(localDay())) ? palMendNow : null;
  /** A gift of coins, and with it pieces and tickets; the id makes it count once. */
  const give = useCallback(
    async (id: string, reason: string, g: Gift) => {
      const at = Date.now(), bonus: Bonus = { id, stars: 0, coins: g.coins, at, reason };
      // What came first, the mark that it was taken last: a phone that dies half way only gives again.
      const extra = [...g.wear.map((w) => thing(wearId(w.id), 0, at, wearId(w.id))), ...(g.tickets ? [thing(`won:drop:${g.tickets}`, 0, at, `${id}:t`)] : []), ...(g.dust ? [thing(dustItem(g.dust), 0, at, `${id}:d`)] : []), ...(g.krazyks ?? []).map((k) => thing(krazykItem(readKrazyk(k)!.series, readKrazyk(k)!.i), 0, at, `${id}:k`))];
      if (extra.length) await add(...extra);
      setBonuses((bs) => [...bs, bonus]);
      live.current += g.coins;
      await store.addBonus(bonus);
      return g;
    },
    [add],
  );
  const duels = useMemo(() => heatEvents.filter((e) => e.id.startsWith('duel:') && e.base > 0).map((e) => ({ at: e.at, won: e.why === 'won' })), [heatEvents]);
  const taken = useMemo(() => new Map(bonuses.map((b) => [b.id, b.at])), [bonuses]);
  const giving = useRef(new Set<string>());

  /* ---------- the month's journey ---------- */

  const swaps = useMemo(() => new Set(purchases.filter((p) => p.itemId.startsWith('tourswap:')).map((p) => p.itemId)), [purchases]);
  const tour = useCallback((id: string) => tourState(id, { results, duels, swaps }, taken, Date.now()), [results, duels, swaps, taken]);
  /** Gives a few prizes as one, under an id that makes them count once. Null when they were given. */
  const payOut = useCallback(
    async (key: string, reason: string, prizes: readonly TourPrize[]): Promise<Gift | null> => {
      if (giving.current.has(key)) return null;
      giving.current.add(key);
      const g = { coins: 0, tickets: 0, dust: 0, wear: [] as WearItem[], krazyks: [] as string[] }, rng = createRng(`${key}:${results[0]?.seed ?? ''}`);
      for (const p of prizes) {
        const owned = wardrobe(list.current);
        if (p.kind === 'krazyk') {
          const { series, i } = readKrazyk(p.id)!;
          if (hasKrazyk(shelfNow(), series, i)) g.coins += ALL_OWNED;
          else g.krazyks.push(p.id);
        } else if (p.kind === 'wear' || p.kind === 'capsule') {
          const w = p.kind === 'wear' ? (owned.has(p.id) ? null : wearById(p.id)!) : openCapsule(p.rarity, owned, () => rng.next());
          if (w) g.wear.push(w);
          else g.coins += ALL_OWNED;
        } else g[p.kind] += p.n;
      }
      return give(key, reason, g);
    },
    [give, results, shelfNow],
  );
  const takeTour = useCallback(
    async (id: string, pick?: { readonly step: number; readonly option: number }, all = false): Promise<Gift | null> => {
      const t = tour(id);
      let got: Gift | null = null;
      const pay = async (key: string, prizes: readonly TourPrize[]) => void (got = together(got, await payOut(key, 'tour', prizes)));
      for (const step of t.open) {
        const node = tourNode(id, step), one = node.choice.length === 1 ? 0 : pick?.step === step ? pick.option : all ? 0 : null;
        if (one !== null) await pay(nodeId(id, step), [node.choice[one]!, ...(node.also ? [node.also] : [])]);
      }
      for (const k of t.bank) await pay(bankId(id, k), [{ kind: 'coins', n: BANK_COINS }]);
      return got;
    },
    [tour, payOut],
  );
  /* ---------- the journey ---------- */

  const story = useMemo(() => storyState(results, new Set(purchases.filter((p) => p.itemId.startsWith('storyskip:')).map((p) => p.itemId)), taken, level), [results, purchases, taken, level]);
  const [storyGift, setStoryGift] = useState<Gift | null>(null);
  const storyTold = useCallback(() => setStoryGift(null), []);
  useEffect(() => {
    if (!ready) return;
    // A station's prize comes by itself.
    for (const { chapter, station } of story.owed) void payOut(storyBonus(chapter, station), 'story', storyPrizes(chapter, station)).then((g) => g && setStoryGift((was) => together(was, g)));
  }, [ready, story, payOut]);
  const skipStation = useCallback(async (chapter: number, station: number) => (await buyOnce(skipItem(chapter, station), SKIP_PRICE)).ok, [buyOnce]);
  const swapTask = useCallback(
    async (slot: Slot) => {
      const day = localDay(), item = swapItem(day, slot);
      if (!list.current.some((p) => p.itemId.startsWith(`tourswap:${day}:`))) await add(thing(item, 0, Date.now(), item));
    },
    [add],
  );
  const takeBox = useCallback(
    async (week: string) => {
      const id = boxId(week);
      if (taken.has(id) || giving.current.has(id)) return null;
      giving.current.add(id);
      return give(id, 'tour', { ...BOX_PRIZE, wear: [] });
    },
    [taken, give],
  );
  // A month that is over: what was left in it comes by itself.
  const [late, setLate] = useState<Gift | null>(null);
  const lateTold = useCallback(() => setLate(null), []);
  const swept = useRef(false);
  useEffect(() => {
    if (!ready || swept.current) return;
    swept.current = true;
    void (async () => {
      for (const id of toursBefore(Date.now()).slice(-3)) {
        const g = await takeTour(id, undefined, true);
        if (g) setLate(g);
      }
    })();
  }, [ready, takeTour]);
  // The gold row and the freezes were sold for a day. They are gone, so what was paid comes back.
  useEffect(() => {
    if (!ready) return;
    for (const p of purchases) {
      const id = `refund:${p.id}`;
      if (!p.coins || !(p.itemId === FREEZE || /^pass:\d+$/.test(p.itemId)) || taken.has(id) || giving.current.has(id)) continue;
      giving.current.add(id);
      void give(id, 'refund', { coins: p.coins, wear: [] });
    }
  }, [ready, purchases, taken, give]);
  /* ---------- mastery ---------- */

  const mastery = useMemo(() => masteries(results), [results]);
  const [badges, setBadges] = useState<readonly { game: string; step: MasteryStep }[]>([]);
  const badgesTold = useCallback(() => setBadges([]), []);
  const badged = useRef(new Set<string>());
  useEffect(() => {
    if (!ready) return;
    const fresh: { game: string; step: MasteryStep }[] = [];
    for (const [game, m] of mastery)
      for (const step of MASTERY.slice(0, m.rank)) {
        const id = masteryBonus(game, step.id);
        if (taken.has(id) || badged.current.has(id)) continue;
        badged.current.add(id);
        fresh.push({ game, step });
        void give(id, 'mastery', { coins: step.coins, wear: [] });
      }
    // Many at once are from games played before there were badges: paid quietly.
    if (fresh.length && fresh.length <= 2) setBadges(fresh);
  }, [ready, mastery, taken, give]);

  // An epic companion brings something small, on some days, after the first game.
  const [brought, setBrought] = useState<Gift | null>(null);
  const broughtTold = useCallback(() => setBrought(null), []);
  const playedToday = results.some((r) => r.result.solved && localDay(new Date(r.finishedAt)) === localDay());
  useEffect(() => {
    if (!ready || !epicPal || !playedToday || !palKey) return;
    const day = localDay(), id = palGiftId(day), g = palGift(day, palKey);
    if (!g || taken.has(id) || giving.current.has(id)) return;
    giving.current.add(id);
    void give(id, 'pal', { ...g, wear: [] }).then(setBrought);
  }, [ready, epicPal, playedToday, palKey, taken, give]);

  // Counted by how close they were when the day began. Looked at again on the hour, and on coming back.
  const [hourNow, setHourNow] = useState(() => `${localDay()} ${new Date().getHours()}`);
  useEffect(() => {
    const look = () => setHourNow(`${localDay()} ${new Date().getHours()}`), t = window.setInterval(look, 60_000);
    document.addEventListener('visibilitychange', look);
    return () => (window.clearInterval(t), document.removeEventListener('visibilitychange', look));
  }, []);
  const finds = useMemo(() => {
    const [day, hour] = hourNow.split(' ') as [string, string], morning = new Date(`${day}T00:00`).getTime();
    const ranks = new Map([...pointsOf(purchases, morning)].filter(([key]) => shelf.count.has(key)).map(([key, n]) => [key, bondAt(n).rank]));
    return findsOf(day, ranks, Number(hour)).filter((f) => !taken.has(f.id));
  }, [hourNow, purchases, shelf, taken]);
  const takeFind = useCallback(
    async (id: string) => {
      const f = finds.find((x) => x.id === id);
      if (!f || giving.current.has(id)) return null;
      giving.current.add(id);
      return give(id, 'pal', { coins: f.coins, tickets: f.tickets, wear: [] });
    },
    [finds, give],
  );

  const present = useCallback(
    async (id: string, coins: number) => {
      if (taken.has(id) || giving.current.has(id)) return null;
      giving.current.add(id);
      return give(id, 'pal', { coins, wear: [] });
    },
    [taken, give],
  );

  const drops = useMemo(() => {
    const days = new Map<string, Set<string>>();
    for (const r of results) {
      const [kind, day] = r.seed.split(':');
      if (kind === 'daily' && r.result.solved && countsForDay(day!, r.gameId)) days.set(day!, (days.get(day!) ?? new Set()).add(r.gameId));
    }
    return dropsWaiting([...days].filter(([, g]) => g.size >= DAILY_COUNT).map(([d]) => d), duels.map((d) => localDay(new Date(d.at))), new Set(taken.keys()), Date.now());
  }, [results, duels, taken]);
  const openDrop = useCallback(
    async (id: string) => {
      if (!drops.includes(id) || giving.current.has(id)) return null;
      giving.current.add(id);
      const rng = createRng(`${id}:${results[0]?.seed ?? ''}`), rand = () => rng.next();
      const rarity = rollDrop(rand), prize = DROP_PRIZE[rarity];
      const w = prize.wear ? openCapsule(prize.wear, wardrobe(list.current), rand) : null;
      const g = await give(id, 'drop', { coins: prize.coins + (prize.wear && !w ? ALL_OWNED : 0), ...(prize.tickets ? { tickets: prize.tickets } : {}), wear: w ? [w] : [] });
      return { ...g, rarity };
    },
    [drops, give, results],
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
    () => ({ ready, coins, results, purchases, refresh, shelf, pool, families, freePulls, tickets, pull, openNight, brew, prize, melt, feed, grow, points, finds, takeFind, present, playedWith, gift, play, won, perks, buyPerk, takeForTickets, shine, palettes, buyPalette, buyOnce, openPack, cook, row, mend, palMend, brought, broughtTold, tour, takeTour, swapTask, story, storyGift, storyTold, skipStation, takeBox, late, lateTold, mastery, badges, badgesTold, drops, openDrop, bonusIds, bonuses, claim, heat, heatDuels, levelUp, celebrated, lifetime, spent, city }),
    [ready, coins, results, purchases, refresh, shelf, pool, families, freePulls, tickets, pull, openNight, brew, prize, melt, feed, grow, points, finds, takeFind, present, playedWith, gift, play, won, perks, buyPerk, takeForTickets, shine, palettes, buyPalette, buyOnce, openPack, cook, row, mend, palMend, brought, broughtTold, tour, takeTour, swapTask, story, storyGift, storyTold, skipStation, takeBox, late, lateTold, mastery, badges, badgesTold, drops, openDrop, bonusIds, bonuses, claim, heat, heatDuels, levelUp, celebrated, lifetime, spent, city],
  );
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): Wallet {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet outside WalletProvider');
  return ctx;
}
/** Every Krazyk there is, for "12 of 96". */
export const ALL_KRAZYKS = SERIES.reduce((n, m) => n + m.krazyks.length, GUESTS.length);
