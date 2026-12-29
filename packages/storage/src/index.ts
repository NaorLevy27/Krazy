import type { GameId, GameResult, Seed } from '@krazy/game-sdk';
import { createStore, del, get, set, update, values, type UseStore } from 'idb-keyval';

export interface SavedGame {
  readonly gameId: GameId;
  readonly seed: Seed;
  readonly difficulty: number;
  readonly puzzle: string;
  readonly state: string;
  readonly elapsedMs: number;
  /** Finished: solved, or lost. `won` tells which. */
  readonly solved: boolean;
  readonly won?: boolean;
  /** The recorded result, shown as it was when a finished game is opened again. */
  readonly result?: GameResult;
  /** What undo must not erase, and the last positions, so a refresh changes nothing. */
  readonly peak?: { readonly mistakes: number; readonly hintsUsed: number };
  readonly nudges?: number;
  readonly history?: readonly string[];
  readonly updatedAt: number;
}

export interface StoredPlacement {
  readonly id: string;
  readonly itemId: string;
  readonly c: number;
  readonly r: number;
  readonly flip: boolean;
}

export interface ResultRecord {
  readonly gameId: GameId;
  readonly seed: Seed;
  readonly difficulty: number;
  readonly result: GameResult;
  /** Stars paid out at solve time, frozen so later tuning never changes a balance. */
  readonly stars: number;
  /** 0-3, kept apart from `stars`: a replay pays only what it improved. */
  readonly rating?: number;
  readonly finishedAt: number;
}

export interface Purchase {
  /** Unique per purchase: decor can be bought more than once. */
  readonly id: string;
  readonly itemId: string;
  readonly price: number;
  /** Paid in arcade coins; without it, `price` is in the stars of old. */
  readonly coins?: number;
  readonly at: number;
}

/** Stars given outside puzzles, such as a resident's thanks. One per id. */
export interface Bonus {
  readonly id: string;
  readonly stars: number;
  /** Given in arcade coins; without it, `stars` are of old. */
  readonly coins?: number;
  readonly at: number;
  readonly reason: string;
}

/** One earning of heat, as the economy package shapes it. One per id; never dropped. */
export interface HeatRecord {
  readonly id: string;
  readonly points: number;
  /** When it was worked out: what the cloud goes by. */
  readonly made: number;
}

/** What the app needs from persistence. The shell depends on this, never on IndexedDB. */
export interface ProgressStore {
  loadGame(seed: Seed): Promise<SavedGame | undefined>;
  saveGame(game: SavedGame): Promise<void>;
  clearGame(seed: Seed): Promise<void>;
  addResult(record: ResultRecord): Promise<void>;
  results(gameId?: GameId): Promise<ResultRecord[]>;
  purchases(): Promise<Purchase[]>;
  /** Appends once per purchase id, so a double tap never charges twice. */
  addPurchase(purchase: Purchase): Promise<void>;
  /** Drops purchases that `keep` turns down, with whatever of theirs stood in the city and what was asked for there. Returns whether any went. */
  dropPurchases(keep: (p: Purchase) => boolean): Promise<boolean>;
  layout(): Promise<StoredPlacement[]>;
  saveLayout(layout: readonly StoredPlacement[]): Promise<void>;
  favorites(): Promise<GameId[]>;
  setFavorite(gameId: GameId, on: boolean): Promise<GameId[]>;
  /** Most recently played first. */
  recentGames(limit?: number): Promise<SavedGame[]>;
  /** When each game was last played in a match, newest time per game. */
  playedInDuels(): Promise<Map<GameId, number>>;
  /** One-time moments, like a game's rules shown on first play. */
  seen(key: string): Promise<boolean>;
  markSeen(key: string): Promise<void>;
  bonuses(): Promise<Bonus[]>;
  /** Appends once per bonus id, so a reward is never collected twice. */
  addBonus(bonus: Bonus): Promise<void>;
  heat(): Promise<HeatRecord[]>;
  /** Appends once per event id. */
  addHeat(events: readonly HeatRecord[]): Promise<void>;
  /** The residents' open requests, as the economy package shapes them. */
  requestBook(): Promise<unknown>;
  saveRequestBook(book: unknown): Promise<void>;
}

export class IdbProgressStore implements ProgressStore {
  private readonly games: UseStore;
  private readonly meta: UseStore;

  constructor() {
    this.games = createStore('krazy-games', 'games');
    this.meta = createStore('krazy-meta', 'meta');
  }

  loadGame(seed: Seed) {
    return get<SavedGame>(seed, this.games);
  }

  saveGame(game: SavedGame) {
    return set(game.seed, game, this.games);
  }

  clearGame(seed: Seed) {
    return del(seed, this.games);
  }

  async addResult(record: ResultRecord) {
    await this.append<ResultRecord>('results', record, (r) => r.seed === record.seed);
  }

  /** Read and write in one transaction, so two saves at the same moment never lose one. */
  private append<T>(key: string, item: T, same: (x: T) => boolean): Promise<void> {
    return update<T[]>(key, (all = []) => (all.some(same) ? all : [...all, item]), this.meta);
  }

  async results(gameId?: GameId) {
    const all = (await get<ResultRecord[]>('results', this.meta)) ?? [];
    return gameId ? all.filter((r) => r.gameId === gameId) : all;
  }

  async purchases() {
    return (await get<Purchase[]>('purchases', this.meta)) ?? [];
  }

  async addPurchase(purchase: Purchase) {
    await this.append<Purchase>('purchases', purchase, (p) => p.id === purchase.id);
  }

  async dropPurchases(keep: (p: Purchase) => boolean) {
    const all = await this.purchases();
    const left = all.filter(keep);
    if (left.length === all.length) return false;
    const ids = new Set(left.map((p) => p.id));
    await set('purchases', left, this.meta);
    await this.saveLayout((await this.layout()).filter((p) => ids.has(p.id)));
    await set('requests', { active: [], lastAt: 0, served: 0 }, this.meta);
    return true;
  }

  async layout() {
    return (await get<StoredPlacement[]>('layout', this.meta)) ?? [];
  }

  async saveLayout(layout: readonly StoredPlacement[]) {
    await set('layout', [...layout], this.meta);
  }

  async favorites() {
    return (await get<GameId[]>('favorites', this.meta)) ?? [];
  }

  async setFavorite(gameId: GameId, on: boolean) {
    await update<GameId[]>('favorites', (all = []) => [...(on ? [gameId] : []), ...all.filter((id) => id !== gameId)], this.meta);
    return this.favorites();
  }

  async seen(key: string) {
    return ((await get<string[]>('seen', this.meta)) ?? []).includes(key);
  }

  async markSeen(key: string) {
    await this.append<string>('seen', key, (k) => k === key);
  }

  async bonuses() {
    return (await get<Bonus[]>('bonuses', this.meta)) ?? [];
  }

  async addBonus(bonus: Bonus) {
    await this.append<Bonus>('bonuses', bonus, (b) => b.id === bonus.id);
  }

  async heat() {
    return (await get<HeatRecord[]>('heat', this.meta)) ?? [];
  }

  async addHeat(events: readonly HeatRecord[]) {
    if (events.length) await update<HeatRecord[]>('heat', (all = []) => mergeHeat(all, events), this.meta);
  }

  requestBook() {
    return get<unknown>('requests', this.meta);
  }

  async saveRequestBook(book: unknown) {
    await set('requests', book, this.meta);
  }

  async recentGames(limit = 6) {
    const all = await values<SavedGame>(this.games);
    // A race that is over (or was left) isn't something to go back to.
    return all.filter((g) => !g.seed.startsWith('duel:')).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, limit);
  }

  async playedInDuels() {
    const out = new Map<GameId, number>();
    for (const g of await values<SavedGame>(this.games))
      // A board that was laid out but never reached doesn't count.
      if (g.seed.startsWith('duel:') && (g.solved || g.elapsedMs > 0)) out.set(g.gameId, Math.max(out.get(g.gameId) ?? 0, g.updatedAt));
    return out;
  }
}

/** Two devices may have worked out the same game: the higher one stays, so heat never goes down. */
export function mergeHeat(have: readonly HeatRecord[], more: readonly HeatRecord[]): HeatRecord[] {
  const by = new Map(have.map((e) => [e.id, e]));
  for (const e of more) if ((by.get(e.id)?.points ?? -1) < e.points) by.set(e.id, e);
  return [...by.values()];
}

/** Consecutive local days, ending today or yesterday, with at least one solved puzzle. */
export function streak(records: readonly ResultRecord[], today = new Date()): number {
  const days = new Set(records.filter((r) => r.result.solved).map((r) => dayKey(new Date(r.finishedAt))));
  const cursor = new Date(today);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (days.has(dayKey(cursor))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export * from './backup';
export * from './cloud';
