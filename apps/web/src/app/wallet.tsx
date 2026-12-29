import {
  autoBuild,
  autoPlace,
  balance,
  canBuy,
  canPlace,
  canUpgrade,
  city as rules,
  earnedTotal,
  heatForDuel,
  heatForResults,
  heatLevel,
  heatTotal,
  levelBonus,
  levelStars,
  EMPTY_BOOK,
  inventory,
  isCityKind,
  isFulfilled,
  itemById,
  levelsFrom,
  MAX_LEVEL,
  nextLand,
  openDistricts,
  openPack as drawPack,
  PACK_PREFIX,
  PACKS,
  PALETTE_PREFIX,
  paletteById,
  paletteId,
  population,
  prizeItem,
  serve,
  tickRequests,
  upgradeId,
  upgradePrice,
  walkersFor,
  wardrobe,
  wearId,
  workSpot,
  type BuyCheck,
  type CityRequest,
  type HeatDuel,
  type HeatEvent,
  type Layout,
  type Placement,
  type RequestBook,
  type WearItem,
} from '@krazy/economy';
import type { Bonus, Purchase, ResultRecord } from '@krazy/storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { grantAchievementStars } from './achievements';
import { countsForDay, DAILY_COUNT } from './daily';
import { registry } from './games';
import { store } from './store';
import { giftCity, onCityBought, planned, useCity, type CityGift } from '../online/city';

export type BuyResult = BuyCheck & { placementId?: string };
export type SpinResult = { ok: false } | { ok: true; slice: number; gift: CityGift; itemId?: string };

interface Wallet {
  ready: boolean;
  stars: number;
  owned: ReadonlySet<string>;
  open: ReadonlySet<number>;
  /** The district that opens next. */
  nextLand: number;
  results: readonly ResultRecord[];
  purchases: readonly Purchase[];
  layout: Layout;
  /** Bought but not on the map. */
  stored: readonly Purchase[];
  check(itemId: string): BuyCheck;
  buy(itemId: string): Promise<BuyResult>;
  /** Buys an item straight onto a chosen tile (paths are laid one tile at a time). */
  buyAt(itemId: string, c: number, r: number): Promise<BuyResult>;
  canPlaceAt(itemId: string, c: number, r: number, exceptId?: string): boolean;
  place(purchaseId: string, c: number, r: number): boolean;
  move(placementId: string, c: number, r: number): boolean;
  flip(placementId: string): void;
  store(placementId: string): void;
  /** Everything back to the store, to lay the city out again. Returns the old layout, for undo. */
  clearLayout(): Layout;
  restoreLayout(layout: Layout): void;
  /**
   * Lays the city out by area. `everything`: the whole city is re-arranged from scratch;
   * otherwise only what waits in storage is placed. Returns the old layout, for undo, and
   * how many things found a spot.
   */
  autoBuild(everything: boolean): { before: Layout; placed: number };
  refresh(): Promise<void>;
  /** What the residents asked for, oldest first. */
  requests: readonly CityRequest[];
  /** Whether the city already has what a request asks for. */
  isDone(request: CityRequest): boolean;
  /** Closes a fulfilled request. What they gave for it: null when nothing more is given today. */
  collect(requestId: string): Promise<CityGift | null>;
  /** Whether today's free spin of the wheel is still there. */
  freeSpin: boolean;
  /** The daily spin, free, once a day: the server turns it. */
  spin(): Promise<SpinResult>;
  /** Colour sets bought (the rose one is always there). */
  palettes: ReadonlySet<string>;
  /** Buys a one-off cosmetic (a wardrobe piece, furniture): `itemId` once, for `price`. */
  buyOnce(itemId: string, price: number): Promise<BuyCheck>;
  /** Opens a pack for its price: the pieces found are owned at once. Null when it can't be bought. */
  openPack(packId: string): Promise<readonly WearItem[] | null>;
  /** Ids of every bonus already paid (achievements, collections, quests). */
  bonusIds: ReadonlySet<string>;
  /** Pays a one-time bonus (a finished collection or quest). */
  claim(id: string, stars: number, reason: 'quest' | 'collection' | 'arcade' | 'duel'): Promise<boolean>;
  /** Gives a city item for free (a quest's gift); it waits in storage. */
  /** Gives an item; with `at`, it is placed straight there when the spot is free. */
  grant(itemId: string, at?: { c: number; r: number }): Promise<void>;
  /** Heat (חריפות): every event, and their sum. Only goes up. */
  heat: { readonly events: readonly HeatEvent[]; readonly total: number };
  /** Writes down matches that are over. `rivalHeat` is unknown for ones from long ago. */
  heatDuels(duels: readonly (Omit<HeatDuel, 'gap'> & { rivalHeat: number | null })[]): Promise<void>;
  /** Titles just reached and not celebrated yet; `past` when worked out from games played before. */
  levelUp: LevelUp | null;
  celebrated(): void;
  /** Every star ever earned (puzzles and bonuses); never goes down. */
  lifetime: number;
  /** Level of each building by placement id (missing = 1): the city's own, or a decoration's. */
  levels: ReadonlyMap<string, number>;
  /** Buys the next level of a building. */
  upgrade(placementId: string): Promise<BuyCheck>;
  buyPalette(id: string): Promise<BuyCheck>;
  /** The latest spend, for the "−N ★" that leaves the counter. */
  spent: { amount: number; at: number } | null;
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

const WalletContext = createContext<Wallet | null>(null);

/** The hosted preview starts with stars so the city can be tried right away. Never in the real app. */
const PREVIEW_STARS = import.meta.env.VITE_PREVIEW ? 150 : 0;

const newId = (itemId: string) => `${itemId}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** One source of truth for stars, purchases and the city layout. */
export function WalletProvider({ children }: { children: ReactNode }) {
  const [results, setResults] = useState<ResultRecord[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [layout, setLayout] = useState<Layout>([]);
  const [bonuses, setBonuses] = useState<Bonus[]>([]);
  const [book, setBook] = useState<RequestBook>(EMPTY_BOOK);
  const [heatEvents, setHeatEvents] = useState<HeatEvent[]>([]);
  const [levelUp, setLevelUp] = useState<LevelUp | null>(null);
  const [ready, setReady] = useState(false);
  const [spent, setSpent] = useState<{ amount: number; at: number } | null>(null);
  const layoutRef = useRef<Layout>([]);
  // The balance as of this instant: a buy lowers it at once, so rapid taps can't spend the same star twice.
  const live = useRef(0);

  const refresh = useCallback(async () => {
    const reached = await settleHeat().catch(() => null);
    if (reached?.title || reached?.past) setLevelUp(reached);
    const [r, p, all, b, rb, h] = await Promise.all([store.results(), store.purchases(), store.layout(), store.bonuses(), store.requestBook(), store.heat()]);
    setHeatEvents(h as unknown as HeatEvent[]);
    // Only what is owned stands in the city.
    const mine = new Set(p.map((x) => x.id));
    const l = all.filter((x) => mine.has(x.id));
    setResults(r);
    setPurchases(p);
    setLayout(l);
    setBonuses(b);
    setBook((rb as RequestBook | undefined) ?? EMPTY_BOOK);
    layoutRef.current = l;
    setReady(true);
  }, []);

  useEffect(() => {
    // Achievements reached before they paid stars get their stars now, once.
    void grantAchievementStars().then(refresh, refresh);
  }, [refresh]);

  const commitLayout = useCallback((next: Layout) => {
    layoutRef.current = next;
    setLayout(next);
    void store.saveLayout(next);
  }, []);

  const stars = useMemo(
    () =>
      balance(
        results.map((r) => ({ seed: r.seed, gameId: r.gameId, solved: r.result.solved, stars: r.stars ?? 0 })),
        purchases,
        DAILY_COUNT,
        bonuses,
        countsForDay,
      ) + PREVIEW_STARS,
    [results, purchases, bonuses],
  );
  live.current = stars;
  const owned = useMemo(() => new Set(purchases.map((p) => p.itemId)), [purchases]);
  const open = useMemo(() => openDistricts(owned), [owned]);
  const stored = useMemo(() => inventory(purchases, layout), [purchases, layout]);
  const next = useMemo(() => nextLand(open), [open]);

  const check = useCallback((itemId: string) => canBuy(itemId, owned, stars), [owned, stars]);

  const buy = useCallback(
    async (itemId: string): Promise<BuyResult> => {
      const verdict = canBuy(itemId, owned, live.current);
      if (!verdict.ok) return verdict;
      const purchase: Purchase = { id: newId(itemId), itemId, price: itemById(itemId)!.price, at: Date.now() };
      // The stars go at once; the save follows.
      setPurchases((ps) => [...ps, purchase]);
      setSpent({ amount: purchase.price, at: Date.now() });
      // New districts may open with this purchase, so place against the updated set.
      const spot = autoPlace(layoutRef.current, itemId, openDistricts(new Set([...owned, itemId])));
      if (spot) commitLayout([...layoutRef.current, { id: purchase.id, itemId, c: spot.c, r: spot.r, flip: false }]);
      live.current -= purchase.price;
      await store.addPurchase(purchase);
      return { ok: true, placementId: spot ? purchase.id : undefined };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [owned, stars, commitLayout, purchases, bonuses],
  );

  const buyAt = useCallback(
    async (itemId: string, c: number, r: number): Promise<BuyResult> => {
      const verdict = canBuy(itemId, owned, live.current);
      if (!verdict.ok) return verdict;
      if (!canPlace(layoutRef.current, itemId, c, r, open)) return { ok: false, reason: 'locked' };
      const purchase: Purchase = { id: newId(itemId), itemId, price: itemById(itemId)!.price, at: Date.now() };
      // The stars go at once; the save follows.
      setPurchases((ps) => [...ps, purchase]);
      setSpent({ amount: purchase.price, at: Date.now() });
      commitLayout([...layoutRef.current, { id: purchase.id, itemId, c, r, flip: false }]);
      live.current -= purchase.price;
      await store.addPurchase(purchase);
      return { ok: true, placementId: purchase.id };
    },
    [owned, stars, open, commitLayout],
  );

  const canPlaceAt = useCallback(
    (itemId: string, c: number, r: number, exceptId?: string) => canPlace(layoutRef.current, itemId, c, r, open, exceptId),
    [open],
  );

  const place = useCallback(
    (purchaseId: string, c: number, r: number) => {
      const p = purchases.find((x) => x.id === purchaseId);
      if (!p || !canPlace(layoutRef.current, p.itemId, c, r, open)) return false;
      commitLayout([...layoutRef.current, { id: p.id, itemId: p.itemId, c, r, flip: false }]);
      return true;
    },
    [purchases, open, commitLayout],
  );

  const move = useCallback(
    (placementId: string, c: number, r: number) => {
      const current = layoutRef.current.find((p) => p.id === placementId);
      if (!current || !canPlace(layoutRef.current, current.itemId, c, r, open, placementId)) return false;
      commitLayout(layoutRef.current.map((p): Placement => (p.id === placementId ? { ...p, c, r } : p)));
      return true;
    },
    [open, commitLayout],
  );

  const flip = useCallback(
    (placementId: string) => commitLayout(layoutRef.current.map((p) => (p.id === placementId ? { ...p, flip: !p.flip } : p))),
    [commitLayout],
  );

  // The city's own buildings, as the server has them.
  const { city, link } = useCity();
  const freeSpin = link === 'ready' && city?.wheel === false;
  const spin = useCallback(async (): Promise<SpinResult> => {
    const gift = await giftCity('wheel');
    if (!gift) return { ok: false };
    const itemId = gift.item ? prizeItem(new Set(purchases.map((p) => p.itemId)), Math.random()) : undefined;
    if (itemId) {
      const won: Purchase = { id: newId(itemId), itemId, price: 0, at: Date.now() };
      await store.addPurchase(won);
    }
    return { ok: true, slice: gift.slice ?? 0, gift, itemId };
  }, [purchases]);

  // What the server wrote (a building, an upgrade, a district): into the wallet, and off the counter.
  useEffect(() => {
    onCityBought((fresh, startedOver) => {
      if (startedOver) return void refresh();
      const cost = fresh.reduce((n, p) => n + p.price, 0);
      if (cost) setSpent({ amount: cost, at: Date.now() });
      setPurchases((ps) => [...ps, ...fresh.filter((p) => !ps.some((x) => x.id === p.id))]);
    });
  }, [refresh]);
  // Every building of the city stands on the map: where it was put, or the nearest free spot.
  useEffect(() => {
    if (!ready) return;
    let next = layoutRef.current;
    for (const p of purchases) {
      if (!isCityKind(p.itemId) || next.some((l) => l.id === p.id)) continue;
      // The town hall stands at the back of the first street, so nothing hides behind it.
      const want = planned.get(p.itemId) ?? (p.itemId === 'hall' ? { c: 0, r: 0 } : undefined);
      const spot = want && canPlace(next, p.itemId, want.c, want.r, open) ? want : workSpot(next, p.itemId, open);
      if (spot) next = [...next, { id: p.id, itemId: p.itemId, c: spot.c, r: spot.r, flip: false }];
    }
    if (next !== layoutRef.current) commitLayout(next);
  }, [ready, purchases, open, layout, commitLayout]);

  const palettes = useMemo(() => new Set([...(city && rules.levelOf(city, 'hall') >= 5 ? ['gold'] : []), 'rose', ...purchases.filter((p) => p.itemId.startsWith(PALETTE_PREFIX)).map((p) => p.itemId.slice(PALETTE_PREFIX.length))]), [purchases, city]);
  const buyPalette = useCallback(
    async (id: string): Promise<BuyCheck> => {
      const pal = paletteById(id);
      if (!pal) return { ok: false, reason: 'unknown' };
      if (palettes.has(id)) return { ok: false, reason: 'owned' };
      if (live.current < pal.price) return { ok: false, reason: 'stars', missing: pal.price - live.current };
      const purchase: Purchase = { id: paletteId(id), itemId: paletteId(id), price: pal.price, at: Date.now() };
      setPurchases((ps) => [...ps, purchase]);
      setSpent({ amount: pal.price, at: Date.now() });
      live.current -= pal.price;
      await store.addPurchase(purchase);
      return { ok: true };
    },
    [palettes],
  );

  const buyOnce = useCallback(
    async (itemId: string, price: number): Promise<BuyCheck> => {
      if (purchases.some((p) => p.itemId === itemId)) return { ok: false, reason: 'owned' };
      if (live.current < price) return { ok: false, reason: 'stars', missing: price - live.current };
      const purchase: Purchase = { id: itemId, itemId, price, at: Date.now() };
      setPurchases((ps) => [...ps, purchase]);
      if (price) setSpent({ amount: price, at: Date.now() });
      live.current -= price;
      await store.addPurchase(purchase);
      return { ok: true };
    },
    [purchases],
  );

  const openPack = useCallback(
    async (packId: string): Promise<readonly WearItem[] | null> => {
      const pack = PACKS.find((p) => p.id === packId);
      if (!pack || live.current < pack.price) return null;
      const got = drawPack(pack, wardrobe(purchases), Math.random);
      if (!got.length) return null;
      const at = Date.now();
      live.current -= pack.price;
      const id = newId(`${PACK_PREFIX}${pack.id}`);
      // The finds first, the price last: a phone that dies half way never pays for nothing.
      const all: Purchase[] = [...got.map((w) => ({ id: wearId(w.id), itemId: wearId(w.id), price: 0, at })), { id, itemId: id, price: pack.price, at }];
      setPurchases((ps) => [...ps, ...all]);
      setSpent({ amount: pack.price, at });
      for (const p of all) await store.addPurchase(p);
      return got;
    },
    [purchases],
  );

  const grant = useCallback(
    async (itemId: string, at?: { c: number; r: number }) => {
      const purchase: Purchase = { id: newId(itemId), itemId, price: 0, at: Date.now() };
      setPurchases((ps) => [...ps, purchase]);
      await store.addPurchase(purchase);
      if (at && canPlace(layoutRef.current, itemId, at.c, at.r, open)) commitLayout([...layoutRef.current, { id: purchase.id, itemId, c: at.c, r: at.r, flip: false }]);
    },
    [open, commitLayout],
  );

  const levels = useMemo(() => {
    const all = levelsFrom(purchases);
    if (city) for (const p of purchases) if (isCityKind(p.itemId)) all.set(p.id, Math.max(1, rules.levelOf(city, p.itemId)));
    return all;
  }, [purchases, city]);
  const bonusIds = useMemo(() => new Set(bonuses.map((b) => b.id)), [bonuses]);
  const claim = useCallback(
    async (id: string, stars: number, reason: 'quest' | 'collection' | 'arcade' | 'duel') => {
      if (bonusIds.has(id)) return false;
      const bonus: Bonus = { id, stars, at: Date.now(), reason };
      setBonuses((bs) => [...bs, bonus]);
      live.current += stars;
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

  const lifetime = useMemo(
    () => earnedTotal(results.map((r) => ({ seed: r.seed, gameId: r.gameId, solved: r.result.solved, stars: r.stars ?? 0 })), DAILY_COUNT, countsForDay) + bonuses.reduce((n, b) => n + b.stars, 0),
    [results, bonuses],
  );
  const upgrade = useCallback(
    async (placementId: string): Promise<BuyCheck> => {
      const base = purchases.find((p) => p.id === placementId);
      const item = base ? itemById(base.itemId) : undefined;
      if (!base || !item || isCityKind(item.id) || !canUpgrade(item)) return { ok: false, reason: 'unknown' };
      const next = (levels.get(placementId) ?? 1) + 1;
      if (next > MAX_LEVEL) return { ok: false, reason: 'owned' };
      const price = upgradePrice(item, next);
      if (live.current < price) return { ok: false, reason: 'stars', missing: price - live.current };
      const id = upgradeId(placementId, next);
      const purchase: Purchase = { id, itemId: id, price, at: Date.now() };
      setPurchases((ps) => [...ps, purchase]);
      setSpent({ amount: price, at: Date.now() });
      live.current -= price;
      await store.addPurchase(purchase);
      return { ok: true };
    },
    [purchases, levels],
  );

  const clearLayout = useCallback(() => {
    const before = layoutRef.current;
    // The working buildings stay where they are: the city keeps running while it is redone.
    commitLayout(before.filter((p) => isCityKind(p.itemId)));
    return before;
  }, [commitLayout]);

  const autoBuildCity = useCallback(
    (everything: boolean) => {
      const before = layoutRef.current;
      const base = everything ? before.filter((p) => isCityKind(p.itemId)) : before;
      const placedIds = new Set(base.map((p) => p.id));
      const things = inventory(purchases, base).filter((p) => !placedIds.has(p.id));
      const after = autoBuild(base, things, open);
      commitLayout(after);
      return { before, placed: after.length - base.length };
    },
    [purchases, open, commitLayout],
  );

  const storeBack = useCallback(
    (placementId: string) => commitLayout(layoutRef.current.filter((p) => p.id !== placementId)),
    [commitLayout],
  );

  // Residents ask for things as time goes by: check when the city changes and once a minute.
  const walkers = walkersFor(population(layout, city ? rules.peopleOf(city).housed : 0));
  useEffect(() => {
    if (!ready) return;
    const tick = () =>
      setBook((now) => {
        const after = tickRequests(now, { owned, open, layout: layoutRef.current, walkers, nextLand: null }, Date.now(), Math.random);
        if (after !== now) void store.saveRequestBook(after);
        return after;
      });
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, [ready, owned, open, walkers]);

  const isDone = useCallback((r: CityRequest) => isFulfilled(r, layout, open), [layout, open]);

  const collect = useCallback(
    async (requestId: string) => {
      const r = book.active.find((x) => x.id === requestId);
      if (!r || !isFulfilled(r, layoutRef.current, open)) return null;
      const gift = await giftCity('request', r.id);
      const after = serve(book, r.id, Date.now());
      setBook(after);
      void store.saveRequestBook(after);
      return gift;
    },
    [book, open],
  );

  const value = useMemo(
    () => ({
      ready,
      stars,
      owned,
      open,
      nextLand: next,
      results,
      purchases,
      layout,
      stored,
      check,
      buy,
      buyAt,
      canPlaceAt,
      place,
      move,
      flip,
      store: storeBack,
      clearLayout,
      autoBuild: autoBuildCity,
      freeSpin,
      spin,
      palettes,
      buyPalette,
      levels,
      upgrade,
      lifetime,
      heat,
      heatDuels,
      levelUp,
      celebrated,
      bonusIds,
      claim,
      grant,
      buyOnce,
      openPack,
      restoreLayout: commitLayout,
      refresh,
      requests: book.active,
      isDone,
      collect,
      spent,
    }),
    [ready, stars, owned, open, next, results, purchases, layout, stored, check, buy, buyAt, canPlaceAt, place, move, flip, storeBack, clearLayout, autoBuildCity, commitLayout, freeSpin, spin, palettes, buyPalette, levels, upgrade, buyOnce, openPack, lifetime, heat, heatDuels, levelUp, celebrated, bonusIds, claim, grant, refresh, book, isDone, collect, spent],
  );
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): Wallet {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet outside WalletProvider');
  return ctx;
}
