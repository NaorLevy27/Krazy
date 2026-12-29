import { createRng, localDay } from '@krazy/game-sdk';
import { doneOf, trailOf, type TrailInput, type TrailTask } from './trail';

/*
 * The season's pass: four weeks, twenty steps, two rows. The heat of ordinary games moves it, and
 * three tasks a week, each time from other games, give a push. The free row is everyone's. The
 * gold row is opened with coins won in the games, and never with money. Both hold only looks,
 * coins and tickets. A season that ended keeps its prizes for one more, so nobody loses any.
 */
export const PASS_DAYS = 28;
export const PASS_STEPS = 20;
export const PASS_STEP = 200;
export const PASS_PRICE = 8_000;
export const TASK_POINTS = 150;
const FROM = '2026-12-29';

const noon = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12);
};
const dayNo = (now: number) => Math.max(0, Math.round((noon(localDay(new Date(now))).getTime() - noon(FROM).getTime()) / 86_400_000));
export const passAt = (now: number) => Math.floor(dayNo(now) / PASS_DAYS) + 1;
export const passDaysLeft = (now: number) => PASS_DAYS - (dayNo(now) % PASS_DAYS);
/** Midnight a season, or a week of it, begins. */
export function passStart(n: number, week = 0): number {
  const d = noon(FROM);
  d.setDate(d.getDate() + (n - 1) * PASS_DAYS + week * 7);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
export const passWeek = (now: number) => Math.floor((dayNo(now) % PASS_DAYS) / 7);

export interface PassTheme {
  readonly name: string;
  readonly icon: string;
  /** On the free row, half way; and at the end of the gold one. Both are nowhere else. */
  readonly mid: string;
  readonly last: string;
}
const THEMES: readonly PassTheme[] = [
  { name: 'קרח ואור', icon: '❄️', mid: 'aurora', last: 'crystal-wings' },
  { name: 'מסע לכוכבים', icon: '🚀', mid: 'planets', last: 'jetpack' },
  { name: 'מעמקים', icon: '🐙', mid: 'sea-bubbles', last: 'tentacles' },
];
export const passTheme = (n: number): PassTheme => THEMES[(n - 1) % THEMES.length]!;

export type PassPrize = { readonly kind: 'coins'; readonly n: number } | { readonly kind: 'tickets'; readonly n: number } | { readonly kind: 'dust'; readonly n: number } | { readonly kind: 'capsule'; readonly rarity: 'rare' | 'epic' | 'legendary' } | { readonly kind: 'wear'; readonly id: string };
export type PassRow = 'free' | 'gold';
/** What each step gives, by row. */
export function passPrize(season: number, step: number, row: PassRow): PassPrize {
  const t = passTheme(season);
  if (row === 'free') {
    if (step === 10) return { kind: 'wear', id: t.mid };
    if (step === 20) return { kind: 'capsule', rarity: 'epic' };
    if (step % 5 === 0) return { kind: 'capsule', rarity: 'rare' };
    return step % 2 ? { kind: 'coins', n: 200 + Math.floor(step / 5) * 50 } : { kind: 'tickets', n: 10 };
  }
  if (step === 20) return { kind: 'wear', id: t.last };
  if (step === 10) return { kind: 'capsule', rarity: 'legendary' };
  if (step % 5 === 0) return { kind: 'capsule', rarity: 'epic' };
  return step % 3 === 0 ? { kind: 'dust', n: 60 } : step % 3 === 1 ? { kind: 'coins', n: 500 } : { kind: 'tickets', n: 25 };
}
export const passItem = (season: number) => `pass:${season}`;
export const passBonus = (season: number, row: PassRow, step: number) => `pass:${season}:${row}:${step}`;

/** The week's three tasks: from other games each week, and none asks for a friend. */
export function passTasks(season: number, week: number): readonly TrailTask[] {
  const rng = createRng(`pass:${season}:${week}`);
  // The trail's own tasks, dealt anew: early stations are easy, later ones harder.
  const all = trailOf(`pass-${season}-${week}`).flatMap((s) => s.tasks).filter((t): t is TrailTask & { kind: 'solve' } => t.kind === 'solve');
  const at = (lo: number, hi: number) => rng.pick(all.filter((t) => t.level >= lo && t.level <= hi && !used.has(t.game)));
  const used = new Set<string>();
  const one = (lo: number, hi: number, times: number): TrailTask => {
    const t = at(lo, hi);
    used.add(t.game);
    return { kind: 'solve', game: t.game, level: t.level, times };
  };
  return [one(1, 2, 3), one(2, 3, 2), { kind: 'daily', times: 3 }];
}

export interface PassState {
  readonly season: number;
  readonly points: number;
  /** Steps reached. */
  readonly step: number;
  readonly tasks: readonly { readonly task: TrailTask; readonly done: number }[];
  readonly gold: boolean;
  /** Prizes that can be taken now. */
  readonly open: readonly { readonly row: PassRow; readonly step: number }[];
}
/** Where a player is in a season. `heat`: every earning, with when. */
export function passState(season: number, heat: readonly { readonly at: number; readonly points: number }[], x: TrailInput, taken: ReadonlySet<string>, gold: boolean, now: number): PassState {
  const from = passStart(season), to = passStart(season + 1);
  let points = heat.reduce((n, e) => n + (e.at >= from && e.at < to ? e.points : 0), 0);
  const weeks = season < passAt(now) ? 4 : passWeek(now) + 1;
  let tasks: PassState['tasks'] = [];
  for (let w = 0; w < weeks; w++) {
    const a = passStart(season, w), b = passStart(season, w + 1);
    const part: TrailInput = { ...x, results: x.results.filter((r) => r.finishedAt < b), duels: x.duels.filter((d) => d < b) };
    tasks = passTasks(season, w).map((task) => ({ task, done: doneOf(task, a, part) }));
    points += tasks.filter((t) => t.done >= t.task.times).length * TASK_POINTS;
  }
  const step = Math.min(PASS_STEPS, Math.floor(points / PASS_STEP));
  const open = (gold ? (['free', 'gold'] as const) : (['free'] as const)).flatMap((row) => Array.from({ length: step }, (_, i) => ({ row, step: i + 1 })).filter((p) => !taken.has(passBonus(season, row, p.step))));
  return { season, points, step, tasks, gold, open };
}
