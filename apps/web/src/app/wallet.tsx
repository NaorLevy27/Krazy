import {
  autoPlace,
  autoBuild,
  districtsShort,
  type DistrictNeed,
  balance,
  canBuy,
  canPlace,
  EMPTY_BOOK,
  inventory,
  isFulfilled,
  itemById,
  landId,
  landPrice,
  nextLand,
  openDistricts,
  population,
  serve,
  tickRequests,
  walkersFor,
  type BuyCheck,
  type CityRequest,
  type Layout,
  type Placement,
  type RequestBook,
  freeSpinId,
  builtId,
  checkInvest,
  earnedTotal,
  investedIn,
  investId,
  isJourneyItem,
  journeyState,
  landId as landIdOf,
  STORY_COUNT,
  type InvestCheck,
  type JourneyState,
  canUpgrade,
  levelsFrom,
  MAX_LEVEL,
  upgradeId,
  upgradePrice,
  PALETTE_PREFIX,
  paletteById,
  paletteId,
  prizeItem,
  sliceFor,
  WHEEL,
} from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import type { Bonus, Purchase, ResultRecord } from '@krazy/storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { grantAchievementStars } from './achievements';
import { countsForDay, DAILY_COUNT } from './daily';
import { store } from './store';

export type BuyResult = BuyCheck & { placementId?: string };
export type SpinResult = { ok: false } | { ok: true; slice: number; stars: number; itemId?: string };

interface Wallet {
  ready: boolean;
  stars: number;
  owned: ReadonlySet<string>;
  open: ReadonlySet<number>;
  /** The district that can be bought next, or null while a story district is still locked. */
  nextLand: number | null;
  results: readonly ResultRecord[];
  purchases: readonly Purchase[];
  layout: Layout;
  /** Bought but not on the map. */
  stored: readonly Purchase[];
  check(itemId: string): BuyCheck;
  buy(itemId: string): Promise<BuyResult>;
  buyLand(index: number): Promise<BuyCheck>;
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
  /** Districts still too empty for the next one to open (none: ready). */
  landShort: readonly DistrictNeed[];
  refresh(): Promise<void>;
  /** What the residents asked for, oldest first. */
  requests: readonly CityRequest[];
  /** Whether the city already has what a request asks for. */
  isDone(request: CityRequest): boolean;
  /** Collects a fulfilled request's bonus stars. */
  collect(requestId: string): Promise<number>;
  /** Whether today's free spin of the wheel is still there. */
  freeSpin: boolean;
  /**
   * The daily spin, free, once a day. Stars won are saved but only show after refresh(), so
   * the screen can land the wheel first.
   */
  spin(): Promise<SpinResult>;
  /** Colour sets bought (the rose one is always there). */
  palettes: ReadonlySet<string>;
  /** Buys a one-off cosmetic (a wardrobe piece, furniture): `itemId` once, for `price`. */
  buyOnce(itemId: string, price: number): Promise<BuyCheck>;
  /** Ids of every bonus already paid (achievements, collections, quests). */
  bonusIds: ReadonlySet<string>;
  /** Pays a one-time bonus (a finished collection or quest). */
  claim(id: string, stars: number, reason: 'quest' | 'collection' | 'arcade' | 'duel'): Promise<boolean>;
  /** Gives a city item for free (a quest's gift); it waits in storage. */
  /** Gives an item; with `at`, it is placed straight there when the spot is free. */
  grant(itemId: string, at?: { c: number; r: number }): Promise<void>;
  /** Where the city stands on its journey: the main project being built now. */
  journey: JourneyState;
  /** Where the active project's building site stands (item projects only). */
  site: { c: number; r: number; itemId: string } | null;
  /** Stars put into the active project, and into the city's projects altogether. */
  investedAll: number;
  /** Every star ever earned (puzzles and bonuses); never goes down. */
  lifetime: number;
  /** Puts stars into the active project. */
  invest(amount: number): Promise<InvestCheck>;
  /** Opens the active project once it is fully funded: the building goes up on its site. */
  openProject(): Promise<boolean>;
  /** A district can't open yet: the open ones need a little more building first. */
  projectBlocked: boolean;
  /** Upgrade level of each building by placement id (missing = 1). */
  levels: ReadonlyMap<string, number>;
  /** Buys the next level of a building. */
  upgrade(placementId: string): Promise<BuyCheck>;
  buyPalette(id: string): Promise<BuyCheck>;
  /** The latest spend, for the "−N ★" that leaves the counter. */
  spent: { amount: number; at: number } | null;
}

const WalletContext = createContext<Wallet | null>(null);

/** The hosted preview starts with stars so the city can be tried right away. Never in the real app. */
const PREVIEW_STARS = import.meta.env.VITE_PREVIEW ? 150 : 0;

/* The active project's site tile, kept on this device so the site doesn't wander. */
const SITE_KEY = 'krazy.site';
const SITE_ID = '__site';
const readSite = (): { pid: string; c: number; r: number } | null => {
  try {
    return JSON.parse(localStorage.getItem(SITE_KEY) ?? 'null') as { pid: string; c: number; r: number } | null;
  } catch {
    return null;
  }
};
const writeSite = (v: { pid: string; c: number; r: number }) => {
  try {
    localStorage.setItem(SITE_KEY, JSON.stringify(v));
  } catch {
    // Storage off: the site is chosen again next visit.
  }
};
const clearSite = () => {
  try {
    localStorage.removeItem(SITE_KEY);
  } catch {
    // Nothing to clear.
  }
};

const newId = (itemId: string) => `${itemId}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** One source of truth for stars, purchases and the city layout. */
export function WalletProvider({ children }: { children: ReactNode }) {
  const [results, setResults] = useState<ResultRecord[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [layout, setLayout] = useState<Layout>([]);
  const [bonuses, setBonuses] = useState<Bonus[]>([]);
  const [book, setBook] = useState<RequestBook>(EMPTY_BOOK);
  const [ready, setReady] = useState(false);
  const [spent, setSpent] = useState<{ amount: number; at: number } | null>(null);
  const layoutRef = useRef<Layout>([]);
  // The balance as of this instant: a buy lowers it at once, so rapid taps can't spend the same star twice.
  const live = useRef(0);

  const refresh = useCallback(async () => {
    const [r, p, l, b, rb] = await Promise.all([store.results(), store.purchases(), store.layout(), store.bonuses(), store.requestBook()]);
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
  const next = useMemo(() => nextLand(open, owned), [open, owned]);

  // The journey, and the building site of its active project. The site keeps its tile once
  // chosen (saved on this device), and nothing else is placed on it while it stands.
  const journey = useMemo(() => journeyState(purchases, open), [purchases, open]);
  const site = useMemo(() => {
    const p = journey.active;
    if (!p || p.build.kind !== 'item') return null;
    const itemId = p.build.itemId;
    const saved = readSite();
    if (saved && saved.pid === p.id && canPlace(layout, itemId, saved.c, saved.r, open)) return { c: saved.c, r: saved.r, itemId };
    const spot = autoPlace(layout, itemId, open);
    if (!spot) return null;
    writeSite({ pid: p.id, c: spot.c, r: spot.r });
    return { ...spot, itemId };
  }, [journey.active, layout, open]);
  const siteRef = useRef(site);
  siteRef.current = site;
  const reserved = useCallback((l: Layout): Layout => {
    const st = siteRef.current;
    return st ? [...l, { id: SITE_ID, itemId: st.itemId, c: st.c, r: st.r, flip: false }] : l;
  }, []);

  const check = useCallback((itemId: string) => canBuy(itemId, owned, stars), [owned, stars]);

  const buy = useCallback(
    async (itemId: string): Promise<BuyResult> => {
      const verdict = canBuy(itemId, owned, live.current);
      if (!verdict.ok) return verdict;
      // The journey's buildings go up through their projects, not the shop.
      if (isJourneyItem(itemId) && !owned.has(itemId)) return { ok: false, reason: 'locked' };
      const purchase: Purchase = { id: newId(itemId), itemId, price: itemById(itemId)!.price, at: Date.now() };
      // The stars go at once; the save follows.
      setPurchases((ps) => [...ps, purchase]);
      setSpent({ amount: purchase.price, at: Date.now() });
      // New districts may open with this purchase, so place against the updated set.
      const spot = autoPlace(reserved(layoutRef.current), itemId, openDistricts(new Set([...owned, itemId])));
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
      if (isJourneyItem(itemId) && !owned.has(itemId)) return { ok: false, reason: 'locked' };
      if (!canPlace(reserved(layoutRef.current), itemId, c, r, open)) return { ok: false, reason: 'locked' };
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

  const buyLand = useCallback(
    async (index: number): Promise<BuyCheck> => {
      // The story districts open through the journey's projects.
      if (index !== next || index < STORY_COUNT) return { ok: false, reason: 'locked' };
      // Each open district must be built up a little before the city grows again.
      if (districtsShort(index, open, layoutRef.current).length) return { ok: false, reason: 'locked' };
      const price = landPrice(index);
      const have = live.current;
      if (have < price) return { ok: false, reason: 'stars', missing: price - have };
      const purchase: Purchase = { id: landId(index), itemId: landId(index), price, at: Date.now() };
      setPurchases((ps) => (ps.some((p) => p.id === purchase.id) ? ps : [...ps, purchase]));
      setSpent({ amount: price, at: Date.now() });
      live.current -= purchase.price;
      await store.addPurchase(purchase);
      return { ok: true };
    },
    [next, stars, open],
  );

  const canPlaceAt = useCallback(
    (itemId: string, c: number, r: number, exceptId?: string) => canPlace(reserved(layoutRef.current), itemId, c, r, open, exceptId),
    [open],
  );

  const place = useCallback(
    (purchaseId: string, c: number, r: number) => {
      const p = purchases.find((x) => x.id === purchaseId);
      if (!p || !canPlace(reserved(layoutRef.current), p.itemId, c, r, open)) return false;
      commitLayout([...layoutRef.current, { id: p.id, itemId: p.itemId, c, r, flip: false }]);
      return true;
    },
    [purchases, open, commitLayout],
  );

  const move = useCallback(
    (placementId: string, c: number, r: number) => {
      const current = layoutRef.current.find((p) => p.id === placementId);
      if (!current || !canPlace(reserved(layoutRef.current), current.itemId, c, r, open, placementId)) return false;
      commitLayout(layoutRef.current.map((p): Placement => (p.id === placementId ? { ...p, c, r } : p)));
      return true;
    },
    [open, commitLayout],
  );

  const flip = useCallback(
    (placementId: string) => commitLayout(layoutRef.current.map((p) => (p.id === placementId ? { ...p, flip: !p.flip } : p))),
    [commitLayout],
  );

  const today = localDay();
  const freeSpin = !purchases.some((p) => p.id === freeSpinId(today));
  const spin = useCallback(async (): Promise<SpinResult> => {
    const id = freeSpinId(localDay());
    if (purchases.some((p) => p.id === id)) return { ok: false };
    const at = Date.now();
    const slice = sliceFor(Math.random());
    const prize = WHEEL[slice]!.prize;
    const paid: Purchase = { id, itemId: id, price: 0, at };
    const itemId = prize.kind === 'item' ? prizeItem(new Set(purchases.map((p) => p.itemId)), Math.random()) : undefined;
    const won: Purchase | null = itemId ? { id: newId(itemId), itemId, price: 0, at } : null;
    setPurchases((ps) => [...ps, paid, ...(won ? [won] : [])]);
    await store.addPurchase(paid);
    if (won) await store.addPurchase(won);
    const stars = prize.kind === 'stars' ? prize.stars : 0;
    if (stars) await store.addBonus({ id: `wheel:${id}`, stars, at, reason: 'wheel' });
    return { ok: true, slice, stars, itemId };
  }, [purchases]);

  const palettes = useMemo(() => new Set([...(journey.finished ? ['gold'] : []), 'rose', ...purchases.filter((p) => p.itemId.startsWith(PALETTE_PREFIX)).map((p) => p.itemId.slice(PALETTE_PREFIX.length))]), [purchases, journey.finished]);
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

  const grant = useCallback(
    async (itemId: string, at?: { c: number; r: number }) => {
      const purchase: Purchase = { id: newId(itemId), itemId, price: 0, at: Date.now() };
      setPurchases((ps) => [...ps, purchase]);
      await store.addPurchase(purchase);
      if (at && canPlace(layoutRef.current, itemId, at.c, at.r, open)) commitLayout([...layoutRef.current, { id: purchase.id, itemId, c: at.c, r: at.r, flip: false }]);
    },
    [open, commitLayout],
  );

  const levels = useMemo(() => levelsFrom(purchases), [purchases]);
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

  // Investing: each amount is one purchase of its own, so it is counted once and never lost.
  const projectBlocked = useMemo(() => {
    const p = journey.active;
    return !!p && p.build.kind === 'land' && districtsShort(p.build.index, open, layout).length > 0;
  }, [journey.active, open, layout]);
  const liveProject = useRef<{ id?: string; remaining: number }>({ remaining: 0 });
  liveProject.current = { id: journey.active?.id, remaining: journey.remaining };
  const invest = useCallback(
    async (amount: number): Promise<InvestCheck> => {
      // Rapid taps see the same render: count what was just put in, so nothing goes in twice.
      if (liveProject.current.id !== journey.active?.id) liveProject.current = { id: journey.active?.id, remaining: journey.remaining };
      const now = { ...journey, remaining: liveProject.current.remaining, ready: liveProject.current.remaining <= 0 };
      const verdict = checkInvest(now, amount, live.current, projectBlocked);
      if (!verdict.ok || !journey.active) return verdict;
      liveProject.current = { id: journey.active.id, remaining: liveProject.current.remaining - verdict.amount };
      const id = investId(journey.active.id, `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`);
      const purchase: Purchase = { id, itemId: id, price: verdict.amount, at: Date.now() };
      live.current -= verdict.amount;
      setPurchases((ps) => [...ps, purchase]);
      setSpent({ amount: verdict.amount, at: Date.now() });
      await store.addPurchase(purchase);
      return verdict;
    },
    [journey, projectBlocked],
  );
  const opening = useRef(false);
  const openProject = useCallback(async () => {
    const p = journey.active;
    if (!p || !journey.ready || opening.current) return false;
    opening.current = true;
    try {
      const at = Date.now();
      const done: Purchase = { id: builtId(p.id), itemId: builtId(p.id), price: 0, at };
      if (p.build.kind === 'land') {
        // The stars are in already: the district itself is free now.
        const plot: Purchase = { id: landIdOf(p.build.index), itemId: landIdOf(p.build.index), price: 0, at };
        setPurchases((ps) => [...ps.filter((x) => x.id !== plot.id), plot, done]);
        await store.addPurchase(plot);
        await store.addPurchase(done);
        return true;
      }
      const spot = siteRef.current;
      const building: Purchase = { id: newId(p.build.itemId), itemId: p.build.itemId, price: 0, at };
      setPurchases((ps) => [...ps, building, done]);
      const free = spot && canPlace(layoutRef.current, building.itemId, spot.c, spot.r, open) ? spot : autoPlace(layoutRef.current, building.itemId, open);
      if (free) commitLayout([...layoutRef.current, { id: building.id, itemId: building.itemId, c: free.c, r: free.r, flip: false }]);
      await store.addPurchase(building);
      await store.addPurchase(done);
      clearSite();
      return true;
    } finally {
      opening.current = false;
    }
  }, [journey, open, commitLayout]);
  const investedAll = useMemo(() => [...investedIn(purchases).values()].reduce((a, b) => a + b, 0), [purchases]);
  const lifetime = useMemo(
    () => earnedTotal(results.map((r) => ({ seed: r.seed, gameId: r.gameId, solved: r.result.solved, stars: r.stars ?? 0 })), DAILY_COUNT, countsForDay) + bonuses.reduce((n, b) => n + b.stars, 0),
    [results, bonuses],
  );
  const upgrade = useCallback(
    async (placementId: string): Promise<BuyCheck> => {
      const base = purchases.find((p) => p.id === placementId);
      const item = base ? itemById(base.itemId) : undefined;
      if (!base || !item || !canUpgrade(item)) return { ok: false, reason: 'unknown' };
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
    commitLayout([]);
    return before;
  }, [commitLayout]);

  const autoBuildCity = useCallback(
    (everything: boolean) => {
      const before = layoutRef.current;
      const base = everything ? [] : before;
      const placedIds = new Set(base.map((p) => p.id));
      const things = inventory(purchases, base).filter((p) => !placedIds.has(p.id));
      const after = autoBuild(reserved(base), things, open).filter((p) => p.id !== SITE_ID);
      commitLayout(after);
      return { before, placed: after.length - base.length };
    },
    [purchases, open, commitLayout],
  );
  const landShort = useMemo(() => (next === null ? [] : districtsShort(next, open, layout)), [next, open, layout]);

  const storeBack = useCallback(
    (placementId: string) => commitLayout(layoutRef.current.filter((p) => p.id !== placementId)),
    [commitLayout],
  );

  // Residents ask for things as time goes by: check when the city changes and once a minute.
  const walkers = walkersFor(population(layout));
  useEffect(() => {
    if (!ready) return;
    const tick = () =>
      setBook((now) => {
        const after = tickRequests(now, { owned, open, layout: layoutRef.current, walkers, nextLand: next }, Date.now(), Math.random);
        if (after !== now) void store.saveRequestBook(after);
        return after;
      });
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, [ready, owned, open, walkers, next]);

  const isDone = useCallback((r: CityRequest) => isFulfilled(r, layout, open), [layout, open]);

  const collect = useCallback(
    async (requestId: string) => {
      const r = book.active.find((x) => x.id === requestId);
      if (!r || !isFulfilled(r, layoutRef.current, open)) return 0;
      const bonus: Bonus = { id: r.id, stars: r.reward, at: Date.now(), reason: r.kind === 'land' ? 'land' : (r.itemId ?? '') };
      await store.addBonus(bonus);
      setBonuses((bs) => (bs.some((b) => b.id === bonus.id) ? bs : [...bs, bonus]));
      const after = serve(book, r.id, Date.now());
      setBook(after);
      void store.saveRequestBook(after);
      return r.reward;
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
      buyLand,
      buyAt,
      canPlaceAt,
      place,
      move,
      flip,
      store: storeBack,
      clearLayout,
      autoBuild: autoBuildCity,
      landShort,
      freeSpin,
      spin,
      palettes,
      buyPalette,
      levels,
      upgrade,
      journey,
      site,
      investedAll,
      lifetime,
      invest,
      openProject,
      projectBlocked,
      bonusIds,
      claim,
      grant,
      buyOnce,
      restoreLayout: commitLayout,
      refresh,
      requests: book.active,
      isDone,
      collect,
      spent,
    }),
    [ready, stars, owned, open, next, results, purchases, layout, stored, check, buy, buyLand, buyAt, canPlaceAt, place, move, flip, storeBack, clearLayout, autoBuildCity, landShort, commitLayout, freeSpin, spin, palettes, buyPalette, levels, upgrade, buyOnce, journey, site, investedAll, lifetime, invest, openProject, projectBlocked, bonusIds, claim, grant, refresh, book, isDone, collect, spent],
  );
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): Wallet {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet outside WalletProvider');
  return ctx;
}
