import {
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
  funById,
  roomItem,
  tixItem,
  type RoomGood,
  funItem,
  perkById,
  perkItem,
  ticketsOf,
  wonItem,
  FOUNDER_STARS,
  FOUNDER_WEAR,
  NIGHT_ITEM,
  pullPrice,
  heatForDuel,
  heatForResults,
  heatLevel,
  heatTotal,
  inCoins,
  levelBonus,
  levelStars,
  openBall,
  openCapsule,
  openGold,
  openLoot,
  NIGHT_OVER,
  type Loot,
  foundSecret,
  secretId,
  secretOf,
  capsuleItem,
  WELCOME,
  openPack as drawPack,
  packById,
  packItem,
  packsSoFar,
  rollPack,
  themeAt,
  PACKS,
  PALETTE_PREFIX,
  paletteById,
  paletteId,
  pull as clawPull,
  SPARKS_FOR_NIGHT,
  STOCK_ID,
  wardrobe,
  wearById,
  wearId,
  dayRow,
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
  type ClawLog,
  clawLog,
  doubleItem,
  FAREWELL_ID,
  farewellOf,
  gameTickets,
  type Target,
  type WearItem,
} from '@krazy/economy';
import { createRng, localDay } from '@krazy/game-sdk';
import type { Bonus, Purchase, ResultRecord } from '@krazy/storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { grantAchievementStars } from './achievements';
import { countsForDay, DAILY_COUNT } from './daily';
import { registry } from './games';
import { isBirthday } from './settings';
import { step } from '../online/measure';
import { store } from './store';

export type BuyCheck = { readonly ok: true } | { readonly ok: false; readonly reason: 'owned' | 'unknown' } | { readonly ok: false; readonly reason: 'coins'; readonly missing: number };
/** What came of a try at the claw. */
export interface Catch {
  readonly result: Pull;
  /** What was in it, when something was caught. */
  readonly loot?: Loot;
  readonly from: 'box' | 'gold' | 'ball';
}

export interface Wallet {
  ready: boolean;
  /** Arcade coins, right now. */
  coins: number;
  results: readonly ResultRecord[];
  purchases: readonly Purchase[];
  refresh(): Promise<void>;
  /** Tries, misses, sparks and the golden night. */
  claw: ClawLog;
  /** Free tries left today. */
  freePulls: number;
  /** Tickets for the prize counter. */
  tickets: number;
  /** One try: paid and written down before the claw is even up, so a closed app changes nothing. Null when it can't be paid. */
  pull(target: Target, grip: number, slot?: number): Promise<Catch | null>;
  /** Spends the sparks: the lights go down, and the glass opens. */
  openNight(): Promise<boolean>;
  /** Something small, once by its id. */
  present(id: string, coins: number, tickets?: number, reason?: string): Promise<Gift | null>;
  /** What the characters that left the game were worth, once; null when there is nothing to give back. */
  farewell(): Promise<(Gift & { readonly n: number }) | null>;
  /** Pays for a go on a ticket machine. */
  play(fun: FunId): Promise<boolean>;
  /** What a go ended with. */
  won(fun: FunId, tickets: number): Promise<void>;
  /** Prizes that do something, bought at the counter. */
  perks: ReadonlySet<string>;
  buyPerk(id: string): Promise<boolean>;
  /** Something for the arcade, or a song, for tickets at the counter. */
  takeForTickets(itemId: string, price: number): Promise<boolean>;
  /** Colour sets bought (the rose one is always there). */
  palettes: ReadonlySet<string>;
  buyPalette(id: string): Promise<BuyCheck>;
  /** Buys a one-off piece of clothing: `itemId` once, for `price`. */
  buyOnce(itemId: string, price: number): Promise<BuyCheck>;
  /** Opens a pack for its price: the pieces found are owned at once. Null when it can't be bought. */
  openPack(packId: string, wish: string | null): Promise<readonly Found[] | null>;
  /** Days in a row, with what covers a missed one. */
  row: DayRow;
  /** Mends a row that just broke. */
  mend(): Promise<boolean>;
  /** The month's secret, just found; until told. */
  secret: Gift | null;
  secretTold(): void;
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
}
/** Instead of a piece, for whoever has them all. */
const ALL_OWNED = 2_000;
/** Two gifts told as one. */
const together = (a: Gift | null, b: Gift | null): Gift | null =>
  a && b ? { coins: a.coins + b.coins, tickets: (a.tickets ?? 0) + (b.tickets ?? 0), wear: [...a.wear, ...b.wear] } : (a ?? b);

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
const freeLeft = (s: ClawLog, aDay: number) => (s.freeEver < WELCOME ? WELCOME - s.freeEver : Math.max(0, aDay - s.freeUsed));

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

  const clawNow = useCallback(() => clawLog(list.current), []);
  const claw = useMemo(() => clawLog(purchases), [purchases]);
  const level = heatLevel(heatTotal(heatEvents)).level;
  const freeADay = isBirthday() ? 3 : 1;
  const freePulls = freeLeft(claw, freeADay);
  const tickets = useMemo(() => ticketsOf(purchases, heatEvents) + gameTickets(results), [purchases, heatEvents, results]);
  const purse = useRef(0);
  purse.current = tickets;

  const pull = useCallback(
    async (target: Target, grip: number, slot = 0): Promise<Catch | null> => {
      const s = clawNow();
      const night = target === 'gold' && s.night !== null;
      const free = !night && freeLeft(s, freeADay) > 0;
      const price = night || free ? 0 : pullPrice(s.misses);
      if (live.current < price) return null;
      // Closed on nothing: no coins, no free try and no miss. Nothing happened.
      const from = target === 'box' || target === 'gold' ? target : ('ball' as const);
      if (grip <= 0) return { result: 'air', from };
      step('pull');
      const at = Date.now(), first = !s.pulls && !night;
      const result = clawPull(target, grip, night ? s.night!.misses : s.misses, first);
      const caught = result === 'hold';
      const paid = thing(clawItem(result, night ? 'night' : free ? 'free' : ''), price, at);
      if (!caught) return await add(paid), { result, from };
      // What is in it is settled now, and seen only when it opens.
      const wears = wardrobe(list.current), things = new Set(list.current.map((p) => p.itemId));
      const loot = target === 'gold' ? openGold(wears, things, Math.random) : target === 'box' ? openLoot(wears, things, Math.random) : openBall(target, wears, Math.random);
      await add(
        paid,
        ...(from === 'ball' ? [thing(capsuleItem(slot), 0, at + 1)] : []),
        ...(loot.wear ? [thing(wearId(loot.wear.id), 0, at + 2, wearId(loot.wear.id))] : []),
        ...(loot.piece ? [thing(roomItem(loot.piece.kind, loot.piece.id), 0, at + 2, roomItem(loot.piece.kind, loot.piece.id))] : []),
        ...(from === 'gold' ? [thing(NIGHT_OVER, 0, at + 3)] : []),
      );
      if (loot.coins) {
        const bonus: Bonus = { id: `loot:${paid.id}`, stars: 0, coins: loot.coins, at, reason: 'claw' };
        setBonuses((bs) => [...bs, bonus]);
        live.current += loot.coins;
        await store.addBonus(bonus);
      }
      return { result, from, loot };
    },
    [add, freeADay, clawNow],
  );
  const openNight = useCallback(
    async () => {
      const s = clawNow();
      if (s.night || s.sparks < SPARKS_FOR_NIGHT) return false;
      await add(thing(NIGHT_ITEM, 0));
      return true;
    },
    [add, clawNow],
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
      await add(...got.map((f, i) => (f.tickets ? thing(doubleItem(f.tickets), 0, at + i) : thing(wearId(f.w.id), 0, at, wearId(f.w.id)))), thing(packItem(pack.id, got), pack.price, at));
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

  /* ---------- the day: a row, a trail, a drop ---------- */

  const row = useMemo(() => dayRow(results.filter((r) => r.result.solved).map((r) => r.finishedAt), purchases), [results, purchases]);
  const mend = useCallback(async () => {
    const m = row.mend;
    if (!m || live.current < mendPrice(m.missed.length)) return false;
    // By the day itself: the same day is never mended twice.
    await add(...m.missed.map((day) => thing(MEND_PREFIX + day, mendPrice(1), Date.now(), MEND_PREFIX + day)));
    return true;
  }, [add, row]);
  /** A gift of coins, and with it pieces and tickets; the id makes it count once. */
  const give = useCallback(
    async (id: string, reason: string, g: Gift) => {
      const at = Date.now(), bonus: Bonus = { id, stars: 0, coins: g.coins, at, reason };
      // What came first, the mark that it was taken last: a phone that dies half way only gives again.
      const extra = [...g.wear.map((w) => thing(wearId(w.id), 0, at, wearId(w.id))), ...(g.tickets ? [thing(`won:drop:${g.tickets}`, 0, at, `${id}:t`)] : [])];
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
      const g = { coins: 0, tickets: 0, wear: [] as WearItem[] }, rng = createRng(`${key}:${results[0]?.seed ?? ''}`);
      for (const p of prizes) {
        const owned = wardrobe(list.current);
        if (p.kind === 'wear' || p.kind === 'capsule') {
          const w = p.kind === 'wear' ? (owned.has(p.id) ? null : wearById(p.id)!) : openCapsule(p.rarity, owned, () => rng.next());
          if (w) g.wear.push(w);
          else g.coins += ALL_OWNED;
        } else g[p.kind] += p.n;
      }
      return give(key, reason, g);
    },
    [give, results],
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

  // The month's secret comes the moment it is done.
  const [secret, setSecret] = useState<Gift | null>(null);
  const secretTold = useCallback(() => setSecret(null), []);
  useEffect(() => {
    const month = localDay().slice(0, 7), id = secretId(month);
    if (!ready || taken.has(id) || giving.current.has(id) || !foundSecret(month, results)) return;
    giving.current.add(id);
    const w = wearById(secretOf(month).wear)!;
    void give(id, 'secret', wardrobe(list.current).has(w.id) ? { coins: ALL_OWNED, wear: [] } : { coins: 0, wear: [w] }).then(setSecret);
  }, [ready, results, taken, give]);

  const present = useCallback(
    async (id: string, coins: number, tickets = 0, reason = 'event') => {
      if (taken.has(id) || giving.current.has(id)) return null;
      giving.current.add(id);
      return give(id, reason, { coins, ...(tickets ? { tickets } : {}), wear: [] });
    },
    [taken, give],
  );

  const farewell = useCallback(async () => {
    if (taken.has(FAREWELL_ID) || giving.current.has(FAREWELL_ID)) return null;
    giving.current.add(FAREWELL_ID);
    const back = farewellOf(list.current, gameDust(results));
    if (!back) return null;
    // Whoever had one gets a piece of clothing with it, worth keeping.
    const w = back.n ? openCapsule('epic', wardrobe(list.current), Math.random) : null;
    const g = await give(FAREWELL_ID, 'farewell', { coins: back.coins + (back.n && !w ? ALL_OWNED : 0), ...(back.tickets ? { tickets: back.tickets } : {}), wear: w ? [w] : [] });
    return { ...g, n: back.n };
  }, [taken, give, results]);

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
    () => ({ ready, coins, results, purchases, refresh, claw, freePulls, tickets, pull, openNight, present, farewell, play, won, perks, buyPerk, takeForTickets, palettes, buyPalette, buyOnce, openPack, row, mend, secret, secretTold, tour, takeTour, swapTask, story, storyGift, storyTold, skipStation, takeBox, late, lateTold, mastery, badges, badgesTold, drops, openDrop, bonusIds, bonuses, claim, heat, heatDuels, levelUp, celebrated, lifetime, spent, city }),
    [ready, coins, results, purchases, refresh, claw, freePulls, tickets, pull, openNight, present, farewell, play, won, perks, buyPerk, takeForTickets, palettes, buyPalette, buyOnce, openPack, row, mend, secret, secretTold, tour, takeTour, swapTask, story, storyGift, storyTold, skipStation, takeBox, late, lateTold, mastery, badges, badgesTold, drops, openDrop, bonusIds, bonuses, claim, heat, heatDuels, levelUp, celebrated, lifetime, spent, city],
  );
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): Wallet {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet outside WalletProvider');
  return ctx;
}
