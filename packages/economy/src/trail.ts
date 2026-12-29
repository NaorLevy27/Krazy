import { createRng, localDay, type Difficulty, type GameCategory } from '@krazy/game-sdk';

/*
 * The trail: fifteen stations a month, three to five small tasks in each, and always from other
 * games. What was done is read from the games played since the station opened, so there is nothing
 * to save but the prize that was taken. A month that is over stays open to finish.
 */
export const STATIONS = 15;
export const STATION_COINS = 800;
/** The first trail also takes in the last days of December. */
export const FIRST_TRAIL = '2027-01';
export const TRAIL_FROM = '2026-12-29';

/** The games the tasks go round. One that joins later says from which month, so a trail never changes under anyone's feet. */
const GAMES: readonly { readonly id: string; readonly cat: GameCategory; readonly from?: string }[] = (
  [
    ['words', 'crossword wordle word-search word-ladder word-square nachshir connections hangman places english-crossword'],
    ['logic', 'sudoku nonogram magic-square'],
    ['spatial', 'zip flow loops water-sort'],
    ['geography', 'worldle globle bordle travle'],
    ['numbers', 'magnitudle dartle'],
    ['memory', 'pairs glance sequence'],
    ['challenges', 'escape-room trivia'],
  ] as const
).flatMap(([cat, ids]) => ids.split(' ').map((id) => ({ id, cat: cat as GameCategory })));

export type TrailTask =
  /** Solve a game, at a level or above, some times. `clean`: without a hint. */
  | { readonly kind: 'solve'; readonly game: string; readonly level: Difficulty; readonly times: number; readonly clean?: boolean }
  /** Different games, any. */
  | { readonly kind: 'variety'; readonly times: number }
  /** The day's three, all of them. */
  | { readonly kind: 'daily'; readonly times: number }
  /** Three stars, in any game. */
  | { readonly kind: 'stars'; readonly level: Difficulty; readonly times: number }
  /** A match with a friend; for whoever has none, games at the hardest level do. */
  | { readonly kind: 'duel'; readonly times: number };

export interface Station {
  readonly n: number;
  readonly tasks: readonly TrailTask[];
  readonly prize: 'coins' | 'capsule' | 'pack' | 'exclusive';
}
export const prizeOf = (n: number): Station['prize'] => (n === STATIONS ? 'exclusive' : n === 10 ? 'pack' : n % 5 === 0 ? 'capsule' : 'coins');

export const trailAt = (now: number): string => {
  const m = localDay(new Date(now)).slice(0, 7);
  return m < FIRST_TRAIL ? FIRST_TRAIL : m;
};
/** Months one can still walk: this one, and those before it. */
export function trailsUntil(now: number): readonly string[] {
  const out: string[] = [], last = trailAt(now);
  for (let [y, m] = FIRST_TRAIL.split('-').map(Number) as [number, number]; ; m === 12 ? ((y += 1), (m = 1)) : (m += 1)) {
    const id = `${y}-${String(m).padStart(2, '0')}`;
    out.push(id);
    if (id >= last) return out;
  }
}
export function trailStart(trail: string): number {
  const [y, m, d] = (trail === FIRST_TRAIL ? TRAIL_FROM : `${trail}-01`).split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).getTime();
}

/** The same trail for everyone, dealt from its month. */
export function trailOf(trail: string): readonly Station[] {
  const rng = createRng(`trail:${trail}`);
  const games = GAMES.filter((g) => !g.from || g.from <= trail);
  let deck: typeof games = [];
  /** The next game in the round, of a kind that is not in the station yet. */
  const next = (kinds: Set<GameCategory>) => {
    if (deck.length < 6) deck = [...deck, ...rng.shuffle(games.filter((g) => !deck.includes(g)))];
    const at = Math.max(0, deck.findIndex((g) => !kinds.has(g.cat)));
    const g = deck[at]!;
    deck = deck.filter((_, i) => i !== at);
    kinds.add(g.cat);
    return g.id;
  };
  return Array.from({ length: STATIONS }, (_, i) => {
    const n = i + 1, kinds = new Set<GameCategory>();
    const size = n <= 5 ? 3 : n <= 11 ? 4 : 5;
    const level = Math.min(5, 1 + Math.floor((n + 1) / 3)) as Difficulty;
    const extra: TrailTask =
      n % 5 === 0
        ? { kind: 'duel', times: n === STATIONS ? 2 : 1 }
        : n % 5 === 2
          ? { kind: 'daily', times: n > 10 ? 2 : 1 }
          : n % 5 === 3
            ? { kind: 'variety', times: 3 + Math.floor(n / 4) }
            : { kind: 'stars', level: Math.max(1, level - 1) as Difficulty, times: 2 + Math.floor(n / 6) };
    const solve = Array.from({ length: size - 1 }, (_, k): TrailTask => {
      const game = next(kinds);
      // Easier ones first, and the last of a station is its hardest.
      const at = Math.max(1, level - (k === size - 2 ? 0 : 1)) as Difficulty;
      return n > 3 && k === size - 2 ? { kind: 'solve', game, level: at, times: 1, clean: true } : { kind: 'solve', game, level: at, times: k === 0 && n > 6 ? 2 : 1 };
    });
    return { n, tasks: [...solve, extra], prize: prizeOf(n) };
  });
}

export interface TrailResult {
  readonly gameId: string;
  readonly seed: string;
  readonly difficulty: number;
  readonly rating?: number;
  readonly finishedAt: number;
  readonly result: { readonly solved: boolean; readonly hintsUsed?: number };
}
export interface TrailInput {
  readonly results: readonly TrailResult[];
  /** When each match with a friend ended. */
  readonly duels: readonly number[];
  /** The day's own three count for the full day. */
  counts(day: string, game: string): boolean;
}
export const goalOf = (t: TrailTask) => t.times;

/** How far a task has come, by what was played since `from`. */
export function doneOf(t: TrailTask, from: number, x: TrailInput): number {
  const won = x.results.filter((r) => r.finishedAt >= from && r.result.solved);
  const n = (() => {
    switch (t.kind) {
      case 'solve':
        return won.filter((r) => r.gameId === t.game && r.difficulty >= t.level && (!t.clean || !r.result.hintsUsed)).length;
      case 'variety':
        return new Set(won.map((r) => r.gameId)).size;
      case 'stars':
        return won.filter((r) => r.rating === 3 && r.difficulty >= t.level).length;
      case 'daily': {
        const days = new Map<string, Set<string>>();
        for (const r of won) {
          const [kind, day] = r.seed.split(':');
          if (kind === 'daily' && x.counts(day!, r.gameId)) days.set(day!, (days.get(day!) ?? new Set()).add(r.gameId));
        }
        return [...days.values()].filter((s) => s.size >= 3).length;
      }
      case 'duel':
        return x.duels.filter((at) => at >= from).length + Math.floor(won.filter((r) => r.difficulty === 5).length / 3);
    }
  })();
  return Math.min(n, goalOf(t));
}

export const stationId = (trail: string, n: number) => `trail:${trail}:${n}`;
export interface TrailState {
  readonly trail: string;
  readonly stations: readonly Station[];
  /** Prizes taken. */
  readonly passed: number;
  readonly progress: readonly number[];
  /** Every task of the open station is done: its prize waits. */
  readonly ready: boolean;
  readonly over: boolean;
}
/** Where the player stands. `taken`: bonuses by id, with when. A station counts from the moment the one before it was taken. */
export function trailState(trail: string, taken: ReadonlyMap<string, number>, x: TrailInput): TrailState {
  const stations = trailOf(trail);
  let passed = 0;
  while (passed < STATIONS && taken.has(stationId(trail, passed + 1))) passed++;
  const over = passed === STATIONS;
  const from = passed ? taken.get(stationId(trail, passed))! : trailStart(trail);
  const progress = over ? [] : stations[passed]!.tasks.map((t) => doneOf(t, from, x));
  return { trail, stations, passed, progress, over, ready: !over && stations[passed]!.tasks.every((t, i) => progress[i]! >= goalOf(t)) };
}

/** One piece a month, that is nowhere else. */
const EXCLUSIVE = ['ice-crown', 'chili-hat', 'jester', 'wreath', 'ufo', 'octopus'] as const;
export function exclusiveOf(trail: string): string {
  const [y, m] = trail.split('-').map(Number) as [number, number];
  return EXCLUSIVE[((y - 2027) * 12 + m - 1) % EXCLUSIVE.length]!;
}
