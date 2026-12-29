import { localDay, stageOf, type Difficulty, type GameCategory } from '@krazy/game-sdk';

/*
 * Heat (חריפות): how good a player is. It is never spent and never goes down, and it sets a
 * level and a title. Every finished puzzle and every match writes one event with everything that
 * went into its points, so the rules can be tuned later without losing what was played.
 */

export const HEAT_ICON = '🌶️';

/** The titles, and the level each one begins at. */
export const HEAT_TITLES: readonly { readonly level: number; readonly title: string }[] = [
  { level: 1, title: 'מתון' },
  { level: 5, title: 'עם נגיעה' },
  { level: 10, title: 'פיקנטי' },
  { level: 20, title: 'חריף' },
  { level: 30, title: 'חריף אש' },
  { level: 45, title: 'שורף' },
  { level: 60, title: 'לוהט' },
  { level: 80, title: 'הר געש' },
  { level: 105, title: 'לאבה' },
  { level: 135, title: 'שמש' },
  { level: 180, title: 'סופרנובה' },
  { level: 250, title: 'חריפות קרייזי' },
];
export const TOP_LEVEL = 250;

/**
 * The heat a level starts at. The first ones come a game or two apart, and each takes a little
 * more than the one before: 20 for the second level, about 1,200 for the last.
 */
export const heatAt = (level: number) => Math.round((20 * (level - 1) + (4.65 * (level - 1) * (level - 2)) / 2) / 5) * 5;

export interface HeatLevel {
  readonly level: number;
  readonly title: string;
  /** The title's place, from 1. */
  readonly rank: number;
  /** The heat this level starts at, and the next one; null at the top. */
  readonly from: number;
  readonly to: number | null;
}

export function heatLevel(heat: number): HeatLevel {
  let level = 1;
  while (level < TOP_LEVEL && heat >= heatAt(level + 1)) level++;
  const rank = HEAT_TITLES.filter((t) => level >= t.level).length;
  return { level, title: HEAT_TITLES[rank - 1]!.title, rank, from: heatAt(level), to: level < TOP_LEVEL ? heatAt(level + 1) : null };
}

/** Stars for reaching a level, once each. They grow as the way to a level does, and a new title is worth five levels. */
export const levelStars = (level: number) => (2 + Math.floor(level / 10)) * (HEAT_TITLES.some((t) => t.level === level) ? 5 : 1);
export const levelBonus = (level: number) => `heat:level:${level}`;

/* ---------- one puzzle ---------- */

export const HEAT_BASE: Readonly<Record<Difficulty, number>> = { 1: 10, 2: 18, 3: 30, 4: 45, 5: 65 };
/** By the rating, 0 (solved, with five hints or more) to 3. */
const PERFORMANCE = [0.35, 0.5, 0.75, 1] as const;
const FIRST = 1.5;
const DAILY = 1.5;
const REPEAT = 0.1;
/** What one day of puzzles pays in full, and the rate past it. */
export const DAY_CAP = 300;
const OVER_CAP = 0.1;
/** Free games at one level of one game: this many a day in full, then less and less. */
export const FREE_A_DAY = 5;
const FADE = [0.5, 0.25, 0.1] as const;
const streakHeat = (days: number) => Math.min(10, 2 * days);

export type HeatWhy = 'stage' | 'daily' | 'free' | 'repeat' | 'faded' | 'won' | 'lost' | 'draw';
export interface HeatEvent {
  /** The puzzle's seed, or `duel:<id>`. */
  readonly id: string;
  /** When it was earned, and when it was worked out (later, for games played before there was heat). */
  readonly at: number;
  readonly made: number;
  readonly game: string;
  readonly difficulty: Difficulty;
  /** All of it, the streak included. */
  readonly points: number;
  /** Where it counts; adds up to `points`. */
  readonly parts: Readonly<Partial<Record<GameCategory, number>>>;
  readonly why: HeatWhy;
  readonly base: number;
  /** How it went (0.35 to 1), and what multiplied or cut it. */
  readonly perf: number;
  readonly times: number;
  /** Part of it came after the day's cap. */
  readonly capped?: boolean;
  /** For the days in a row, with the day's first puzzle. */
  readonly streak?: number;
  /** A match: who against, and how many titles above me they were. */
  readonly rival?: string;
  readonly gap?: number;
}

export interface HeatResult {
  readonly gameId: string;
  readonly seed: string;
  readonly difficulty: number;
  readonly result: { readonly solved: boolean; readonly hintsUsed: number };
  readonly stars: number;
  readonly rating?: number;
  readonly finishedAt: number;
}

/** 0 to 3. Old records keep only their stars: a replay's say what it improved, so it gets at least one. */
const ratingOf = (r: HeatResult) => (r.result.hintsUsed >= 5 ? 0 : Math.max(1, Math.min(3, r.rating ?? Math.round(r.stars / r.difficulty))));
/** The same stage is the same puzzle, whichever of its boards was dealt. */
const puzzleOf = (r: HeatResult) => {
  const stage = stageOf(r.seed);
  return stage === null ? r.seed : `stage:${r.gameId}:${stage}`;
};
const dayOf = (at: number) => localDay(new Date(at));
const dayBefore = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return localDay(new Date(y, m - 1, d - 1, 12));
};

/**
 * The events that are missing for these results, in the order they were played. What already has
 * an event is left as it is, and counts toward its day. The first time, that is the whole history.
 */
export function heatForResults(results: readonly HeatResult[], have: readonly HeatEvent[], category: (game: string) => GameCategory | undefined, now = Date.now()): HeatEvent[] {
  const events = new Map(have.map((e) => [e.id, e]));
  // Boards of a match are paid by the match.
  const solved = results.filter((r) => r.result.solved && !r.seed.startsWith('duel:') && category(r.gameId)).sort((a, b) => a.finishedAt - b.finishedAt);
  const met = new Set<string>();
  const day = new Map<string, number>();
  const free = new Map<string, number>();
  const paidStreak = new Set(have.filter((e) => e.streak).map((e) => dayOf(e.at)));
  // Matches don't count toward a streak: it is about sitting down to a puzzle.
  const played = new Set(solved.map((r) => dayOf(r.finishedAt)));
  const out: HeatEvent[] = [];
  for (const r of solved) {
    const today = dayOf(r.finishedAt);
    const puzzle = puzzleOf(r);
    const again = met.has(puzzle);
    met.add(puzzle);
    const daily = r.seed.startsWith('daily:');
    const isFree = !daily && stageOf(r.seed) === null;
    const freeKey = `${today}:${r.gameId}:${r.difficulty}`;
    const nth = isFree ? (free.get(freeKey) ?? 0) + 1 : 0;
    if (isFree) free.set(freeKey, nth);
    const known = events.get(r.seed);
    if (known) {
      day.set(today, (day.get(today) ?? 0) + known.points - (known.streak ?? 0));
      continue;
    }
    const difficulty = Math.max(1, Math.min(5, r.difficulty)) as Difficulty;
    const base = HEAT_BASE[difficulty];
    const perf = PERFORMANCE[ratingOf(r)]!;
    const faded = nth > FREE_A_DAY;
    const why: HeatWhy = again ? 'repeat' : faded ? 'faded' : daily ? 'daily' : isFree ? 'free' : 'stage';
    const times = why === 'repeat' ? REPEAT : why === 'faded' ? FADE[Math.min(FADE.length, nth - FREE_A_DAY) - 1]! : why === 'daily' ? DAILY : why === 'stage' ? FIRST : 1;
    const full = Math.max(1, Math.round(base * perf * times));
    const room = Math.max(0, DAY_CAP - (day.get(today) ?? 0));
    // Finishing always pays something.
    const own = full <= room ? full : Math.max(1, room + Math.round((full - room) * OVER_CAP));
    day.set(today, (day.get(today) ?? 0) + own);
    let streak = 0;
    if (!paidStreak.has(today)) {
      paidStreak.add(today);
      let days = 1;
      for (let d = dayBefore(today); played.has(d); d = dayBefore(d)) days++;
      streak = streakHeat(days);
    }
    const points = own + streak;
    out.push({ id: r.seed, at: r.finishedAt, made: now, game: r.gameId, difficulty, points, parts: { [category(r.gameId)!]: points }, why, base, perf, times, ...(own < full ? { capped: true } : {}), ...(streak ? { streak } : {}) });
  }
  return out;
}

/* ---------- a match ---------- */

export interface HeatDuel {
  readonly id: string;
  readonly at: number;
  readonly difficulty: Difficulty;
  readonly outcome: 'won' | 'lost' | 'draw';
  /** I walked out in the middle: nothing for taking part. */
  readonly quit: boolean;
  readonly rival: string;
  /** Titles the rival is above me; 0 when it isn't known. */
  readonly gap: number;
  /** The games of its rounds. */
  readonly games: readonly string[];
}

const DUEL_AGAIN = [1, 0.5, 0.25] as const;
/** A win: more against someone hotter, less against someone milder. */
export const winHeat = (gap: number) => (gap >= 0 ? 40 + Math.min(40, 5 * gap) : Math.max(15, 40 + 5 * gap));

/** The event of one match that is over. `have` tells how many were played with the same rival that day. */
export function heatForDuel(d: HeatDuel, have: readonly HeatEvent[], category: (game: string) => GameCategory | undefined, now = Date.now()): HeatEvent {
  const base = d.quit ? 0 : d.outcome === 'won' ? winHeat(d.gap) : d.outcome === 'draw' ? 15 : 5;
  const today = dayOf(d.at);
  const before = have.filter((e) => e.rival === d.rival && e.id !== d.id && dayOf(e.at) === today).length;
  const times = DUEL_AGAIN[Math.min(before, DUEL_AGAIN.length - 1)]!;
  const points = base ? Math.max(1, Math.round(base * times)) : 0;
  return { id: d.id, at: d.at, made: now, game: d.games[0] ?? '', difficulty: d.difficulty, points, parts: share(points, d.games.map((g) => category(g) ?? 'challenges')), why: d.outcome, base, perf: 1, times, rival: d.rival, gap: d.gap };
}

/** Splits points evenly between the rounds' categories, down to the last one. */
function share(points: number, cats: readonly GameCategory[]): Partial<Record<GameCategory, number>> {
  const out: Partial<Record<GameCategory, number>> = {};
  const of = cats.length ? cats : (['challenges'] as const);
  of.forEach((c, i) => {
    const n = Math.floor((points * (i + 1)) / of.length) - Math.floor((points * i) / of.length);
    if (n) out[c] = (out[c] ?? 0) + n;
  });
  return out;
}

/* ---------- adding up ---------- */

export const heatTotal = (events: readonly HeatEvent[], since = 0) => events.reduce((n, e) => n + (e.at >= since ? e.points : 0), 0);

export function heatByCategory(events: readonly HeatEvent[]): Partial<Record<GameCategory, number>> {
  const out: Partial<Record<GameCategory, number>> = {};
  for (const e of events) for (const [c, n] of Object.entries(e.parts) as [GameCategory, number][]) out[c] = (out[c] ?? 0) + n;
  return out;
}
