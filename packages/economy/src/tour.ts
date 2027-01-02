import { GAME_TICKETS_FROM } from './tickets';
import { createRng, localDay } from '@krazy/game-sdk';

/*
 * The month's journey: the one monthly track there is. Thirty nodes, and
 * any finished game moves it. The first ones come quickly; from the middle on each takes twice as
 * much, and the rare prizes wait there. The tasks only hurry it along, and none asks for one certain game,
 * for a friend, for spending or for sharing. Everything is read from what was played, so nothing
 * is saved but the prizes that were taken and a task that was swapped. Points are never spent.
 */
export const TOUR_STEPS = 30;
export const EASY_STEPS = 14, EASY_STEP = 25, TOUR_STEP = 50;
/** Points that the first `n` nodes take together. */
export const pointsTo = (n: number) => Math.min(n, EASY_STEPS) * EASY_STEP + Math.max(0, n - EASY_STEPS) * TOUR_STEP;
export const TOUR_POINTS = pointsTo(TOUR_STEPS);
const stepOf = (points: number) => Math.min(TOUR_STEPS, points < pointsTo(EASY_STEPS) ? Math.floor(points / EASY_STEP) : EASY_STEPS + Math.floor((points - pointsTo(EASY_STEPS)) / TOUR_STEP));
/** A finished game, and as much again for solving it. */
export const FINISHED = 5, SOLVED = 5;
/** What a day of games pays in full; every game past it still pays a little. */
export const FULL_A_DAY = 30, PAST_FULL = 2;
export const DAILY_POINTS = 10, WEEKLY_POINTS = 25;
export const LAST_WEEK = 1.5;
/** Past the end, this many points turn into coins. */
export const BANK_POINTS = 25, BANK_COINS = 150;
/** One given up at once is not a finished game. */
const PLAYED_MS = 20_000;

/* ---------- months ---------- */

/** The first journey also takes in the last days of December. */
export const FIRST_TOUR = '2027-01', TOUR_FROM = '2026-12-29';
export const tourAt = (now: number): string => {
  const m = localDay(new Date(now)).slice(0, 7);
  return m < FIRST_TOUR ? FIRST_TOUR : m;
};
const monthNo = (tour: string) => {
  const [y, m] = tour.split('-').map(Number) as [number, number];
  return (y - 2027) * 12 + m - 1;
};
const monthOf = (n: number) => `${2027 + Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
export const tourAfter = (tour: string) => monthOf(monthNo(tour) + 1);
/** The months before this one, the oldest first. */
export const toursBefore = (now: number): readonly string[] => Array.from({ length: monthNo(tourAt(now)) }, (_, i) => monthOf(i));
export function tourStart(tour: string): number {
  const [y, m, d] = (tour === FIRST_TOUR ? TOUR_FROM : `${tour}-01`).split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).getTime();
}
export const tourEnd = (tour: string) => tourStart(tourAfter(tour));
/** Midnight, some days on: counted by the calendar, as a day may have 23 hours. */
const daysOn = (at: number, n: number) => {
  const d = new Date(at);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
};
export const tourDaysLeft = (now: number) => Math.max(1, Math.round((tourEnd(tourAt(now)) - daysOn(now, 0)) / 86_400_000));
const isLastWeek = (tour: string, at: number) => at >= daysOn(tourEnd(tour), -7);

/* ---------- prizes ---------- */

export type TourPrize =
  | { readonly kind: 'coins' | 'tickets'; readonly n: number }
  | { readonly kind: 'capsule'; readonly rarity: 'rare' | 'epic' | 'legendary' }
  | { readonly kind: 'wear'; readonly id: string };
export interface TourNode {
  /** One prize, or several to choose one of. */
  readonly choice: readonly TourPrize[];
  /** Comes whatever was chosen. */
  readonly also?: TourPrize;
}
/** Nowhere else, and each comes back in later months: nobody misses one for good. */
const HATS = ['ice-crown', 'chili-hat', 'jester', 'wreath', 'ufo', 'octopus'], AURAS = ['aurora', 'planets', 'sea-bubbles'], EXTRAS = ['crystal-wings', 'jetpack', 'tentacles'];
const CAPSULE: Readonly<Record<number, 'rare' | 'epic'>> = { 10: 'rare', 24: 'rare' };
export function tourNode(tour: string, step: number): TourNode {
  const m = monthNo(tour), wear = (id: string): TourPrize => ({ kind: 'wear', id });
  switch (step) {
    case 1:
      return { choice: [{ kind: 'coins', n: 500 }, { kind: 'tickets', n: 40 }] };
    case 7:
      return { choice: [{ kind: 'coins', n: 1_200 }, { kind: 'tickets', n: 60 }] };
    case 14:
      return { choice: [wear(HATS[m % 6]!), wear(AURAS[m % 3]!)] };
    case 21:
      return { choice: [{ kind: 'capsule', rarity: 'rare' }, { kind: 'coins', n: 3_000 }, { kind: 'tickets', n: 170 }] };
    case 30:
      return { choice: [wear(EXTRAS[m % 3]!), wear(HATS[(m + 3) % 6]!)], also: { kind: 'capsule', rarity: 'epic' } };
  }
  // The first month began with one here, and it is kept for it.
  if (step === 4 && m === 0) return { choice: [{ kind: 'capsule', rarity: 'rare' }] };
  if (CAPSULE[step]) return { choice: [{ kind: 'capsule', rarity: CAPSULE[step] }] };
  // A little more the further one is.
  return { choice: [step % 3 === 2 ? { kind: 'coins', n: 300 + 50 * Math.floor(step / 2.5) } : step % 3 === 0 ? { kind: 'tickets', n: 10 + step } : { kind: 'tickets', n: 18 + 2 * step }] };
}
export const nodeId = (tour: string, step: number) => `tour:${tour}:${step}`;
export const bankId = (tour: string, n: number) => `tour:${tour}:bank:${n}`;

/* ---------- tasks ---------- */

export const GROUPS = [
  { id: 'words', name: 'מילים', games: ['wordle', 'connections', 'word-search', 'word-ladder', 'word-square', 'hangman', 'places', 'crossword', 'english-crossword'] },
  { id: 'logic', name: 'היגיון ומספרים', games: ['sudoku', 'nonogram', 'magic-square', 'magnitudle', 'dartle'] },
  { id: 'spatial', name: 'מרחב', games: ['zip', 'flow', 'loops', 'water-sort'] },
  { id: 'geography', name: 'גאוגרפיה', games: ['worldle', 'globle', 'bordle', 'travle'] },
  { id: 'memory', name: 'זיכרון וקשב', games: ['pairs', 'glance', 'sequence'] },
  { id: 'challenges', name: 'אתגרים', games: ['trivia', 'nachshir', 'nachshir-en', 'escape-room'] },
] as const;
export type Group = (typeof GROUPS)[number];
const dayNo = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return Math.max(0, Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 29)) / 86_400_000));
};
const roundOf = (n: number): readonly Group[] => createRng(`tour-groups:${n}`).shuffle(GROUPS);
/** Each kind of game once in six days, and never two days running. */
export function groupOf(day: string, swapped = false): Group {
  const n = dayNo(day), round = Math.floor(n / GROUPS.length), i = n % GROUPS.length;
  let order = roundOf(round);
  // The last of a round decides nothing by itself: only a round that begins with it is turned.
  for (let r = 1, prev = roundOf(0); r <= round; r++) {
    order = roundOf(r);
    if (order[0]!.id === prev.at(-1)!.id) order = [...order.slice(1), order[0]!];
    prev = order;
  }
  return order[(i + (swapped ? 3 : 0)) % GROUPS.length]!;
}
/** Three to go straight to; any other of the kind counts as well. */
export const shortcuts = (day: string, g: Group): readonly string[] => createRng(`tour-short:${day}`).shuffle(g.games).slice(0, 3);
export const SKILLS = ['stars', 'clean', 'level'] as const;
export type Skill = (typeof SKILLS)[number];
export const skillOf = (day: string, swapped = false): Skill => SKILLS[(dayNo(day) + (swapped ? 1 : 0)) % SKILLS.length]!;

export type WeeklyKind = 'games' | 'kinds' | 'stars' | 'days' | 'level' | 'clean';
export interface WeeklyTask {
  readonly kind: WeeklyKind;
  readonly times: number;
}
const WEEKLY: Readonly<Record<WeeklyKind, readonly [number, number]>> = { games: [5, 6], kinds: [3, 4], stars: [3, 4], days: [3, 3], level: [3, 4], clean: [4, 5] };
/** Two a week. Once open, a task stays to the end of the month. */
export function weeklyTasks(tour: string, week: number): readonly WeeklyTask[] {
  const kinds = createRng(`tour-weeks:${tour}`).shuffle(Object.keys(WEEKLY) as WeeklyKind[]);
  return [0, 1].map((i) => {
    const n = week * 2 + i, kind = kinds[n % kinds.length]!;
    return { kind, times: WEEKLY[kind][n < kinds.length ? 0 : 1] };
  });
}

/* ---------- where a player stands ---------- */

export interface TourResult {
  readonly gameId: string;
  readonly seed: string;
  readonly difficulty: number;
  readonly rating?: number;
  readonly finishedAt: number;
  readonly result: { readonly solved: boolean; readonly timeMs?: number; readonly hintsUsed?: number };
}
export interface TourInput {
  readonly results: readonly TourResult[];
  readonly duels: readonly { readonly at: number; readonly won: boolean }[];
  /** `tourswap:<day>:<slot>` */
  readonly swaps: ReadonlySet<string>;
}
/** The first task can't be harder than it is, so only the other two may be swapped, one a day. */
export type Slot = 'group' | 'skill';
export const SWAP_PREFIX = 'tourswap:';
/** One id for the whole day: a second swap, on any phone, is the same record. */
export const swapItem = (day: string, slot: Slot) => `${SWAP_PREFIX}${day}:${slot}`;
const swapOf = (day: string, swaps: ReadonlySet<string>): Slot | null => (swaps.has(swapItem(day, 'group')) ? 'group' : swaps.has(swapItem(day, 'skill')) ? 'skill' : null);

const fine = (r: TourResult) => !r.seed.startsWith('duel:') && (r.result.solved || (r.result.timeMs ?? 0) >= PLAYED_MS);
const skilled = (r: TourResult, s: Skill) => r.result.solved && (s === 'stars' ? r.rating === 3 : s === 'clean' ? !r.result.hintsUsed : r.difficulty >= 3);

export interface DayTasks {
  readonly day: string;
  readonly group: Group;
  readonly skill: Skill;
  readonly swapped: Slot | null;
  /** Any game; one of the day's kind; a match, or something done well. */
  readonly done: readonly [boolean, boolean, boolean];
}
/** What was done before a swap still counts after it. */
export function dayTasks(day: string, x: TourInput): DayTasks {
  const swapped = swapOf(day, x.swaps);
  const mine = x.results.filter((r) => fine(r) && localDay(new Date(r.finishedAt)) === day);
  const met = x.duels.some((d) => localDay(new Date(d.at)) === day);
  const groups = [groupOf(day), ...(swapped === 'group' ? [groupOf(day, true)] : [])], skills = [skillOf(day), ...(swapped === 'skill' ? [skillOf(day, true)] : [])];
  return {
    day,
    group: groups.at(-1)!,
    skill: skills.at(-1)!,
    swapped,
    done: [mine.length > 0 || met, mine.some((r) => groups.some((g) => (g.games as readonly string[]).includes(r.gameId))), met || mine.some((r) => skills.some((s) => skilled(r, s)))],
  };
}
const GROUP_OF = new Map(GROUPS.flatMap((g) => g.games.map((id) => [id as string, g.id as string])));
export function weeklyDone(t: WeeklyTask, from: number, to: number, x: TourInput): number {
  const won = x.results.filter((r) => fine(r) && r.finishedAt >= from && r.finishedAt < to && r.result.solved);
  const n =
    t.kind === 'games' ? new Set(won.map((r) => r.gameId)).size
    : t.kind === 'kinds' ? new Set(won.map((r) => GROUP_OF.get(r.gameId))).size
    : t.kind === 'days' ? new Set(won.map((r) => localDay(new Date(r.finishedAt)))).size
    : won.filter((r) => skilled(r, t.kind as Skill)).length;
  return Math.min(n, t.times);
}

export interface TourState {
  readonly tour: string;
  readonly points: number;
  /** Nodes reached, 0 to 30. */
  readonly step: number;
  /** Nodes whose prize waits, and full parts of the bank. */
  readonly open: readonly number[];
  readonly bank: readonly number[];
  readonly today: DayTasks;
  readonly weekly: readonly { readonly task: WeeklyTask; readonly done: number; readonly week: number }[];
  /** This is the last week: everything counts for more. */
  readonly boost: boolean;
  /** Points to the next node, or to the next coins from the bank; and about how many solved games that is. */
  readonly left: number;
  /** All that this part takes. */
  readonly need: number;
  readonly games: number;
}
export function tourState(tour: string, x: TourInput, taken: { has(id: string): boolean }, now: number): TourState {
  const from = tourStart(tour), to = tourEnd(tour), times = (at: number) => (isLastWeek(tour, at) ? LAST_WEEK : 1);
  const inside = (at: number) => at >= from && at < to;
  const day = new Map<string, number>(), days = new Map<string, number>();
  let points = 0;
  const moves = [
    ...x.results.filter((r) => inside(r.finishedAt) && fine(r)).map((r) => ({ at: r.finishedAt, n: FINISHED + (r.result.solved ? SOLVED : 0) })),
    ...x.duels.filter((d) => inside(d.at)).map((d) => ({ at: d.at, n: FINISHED + (d.won ? SOLVED : 0) })),
  ].sort((a, b) => a.at - b.at);
  for (const m of moves) {
    const d = localDay(new Date(m.at)), had = day.get(d) ?? 0, n = Math.max(PAST_FULL, Math.min(m.n, FULL_A_DAY - had));
    day.set(d, had + n);
    days.set(d, m.at);
    points += Math.round(n * times(m.at));
  }
  const today = localDay(new Date(now)), part = { ...x, results: x.results.filter((r) => inside(r.finishedAt)), duels: x.duels.filter((d) => inside(d.at)) };
  for (const [d, at] of days) points += dayTasks(d, part).done.filter(Boolean).length * Math.round(DAILY_POINTS * times(at));
  const weekly: TourState['weekly'][number][] = [];
  for (let w = 0; w < 4 && daysOn(from, w * 7) <= now; w++)
    for (const task of weeklyTasks(tour, w)) {
      const done = weeklyDone(task, daysOn(from, w * 7), to, x);
      weekly.push({ task, done, week: w });
      if (done >= task.times) points += WEEKLY_POINTS;
    }
  const step = stepOf(points);
  const open = Array.from({ length: step }, (_, i) => i + 1).filter((n) => !taken.has(nodeId(tour, n)));
  const bank = Array.from({ length: Math.max(0, Math.floor((points - TOUR_POINTS) / BANK_POINTS)) }, (_, i) => i + 1).filter((n) => !taken.has(bankId(tour, n)));
  const size = step >= TOUR_STEPS ? BANK_POINTS : pointsTo(step + 1) - pointsTo(step), left = size - ((points - pointsTo(step)) % size), boost = isLastWeek(tour, now), tasks = dayTasks(today, part);
  // The day's first task comes with whatever is played next.
  let games = 0, had = day.get(today) ?? 0, need = left - (tasks.done[0] ? 0 : Math.round(DAILY_POINTS * times(now)));
  do {
    const n = Math.max(PAST_FULL, Math.min(FINISHED + SOLVED, FULL_A_DAY - had));
    (had += n), (need -= Math.round(n * times(now))), games++;
  } while (need > 0);
  return { tour, points, step, open, bank, today: tasks, weekly, boost, left, need: size, games };
}

/* ---------- the week's box, together ---------- */

/** The heat of a week, mine and my friends' in one heap. Friends only ever help. */
export const BOX_HEAT = 500;
export const BOX_PRIZE = { coins: 500, tickets: 15 } as const;
export const boxId = (weekKey: string) => `tourbox:${weekKey}`;
/** Chili powder that finished games gave, until tickets took its place. */
const GAME_DUST = { solved: 2, finished: 1, aDay: 12 } as const;
export function gameDust(results: readonly TourResult[]): number {
  const day = new Map<string, number>(), from = tourStart(FIRST_TOUR);
  for (const r of results) if (r.finishedAt >= from && r.finishedAt < GAME_TICKETS_FROM && fine(r)) {
    const d = localDay(new Date(r.finishedAt));
    day.set(d, Math.min(GAME_DUST.aDay, (day.get(d) ?? 0) + (r.result.solved ? GAME_DUST.solved : GAME_DUST.finished)));
  }
  return [...day.values()].reduce((n, x) => n + x, 0);
}
