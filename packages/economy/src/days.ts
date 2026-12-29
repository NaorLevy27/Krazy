import { localDay } from '@krazy/game-sdk';

/*
 * Days in a row, forgivingly. Two freezes come with every month, and each covers a missed day by
 * itself. A row that broke in the last two days can be mended, for coins. The row is worked out
 * from what was played and bought, the same on every phone.
 */
/** They were sold for a day; what was paid went back. */
export const FREEZE = 'freeze';
/** With every month, and at most this many are kept. */
export const FREEZES = 2;
/** The first ones came on this day. */
const GIVEN_FROM = '2026-12-29';
export const MEND_PREFIX = 'mend:';
export const MEND_PRICE = 1_500;
/** Shorter rows are quicker to play again than to mend. */
export const MEND_FROM = 3;

const dayAt = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12);
};
export const dayPlus = (day: string, n: number) => {
  const d = dayAt(day);
  d.setDate(d.getDate() + n);
  return localDay(d);
};

export interface DayRow {
  /** Days in a row, today included once it was played. */
  readonly days: number;
  readonly today: boolean;
  /** Freezes left. */
  readonly freezes: number;
  /** Days a freeze or a mend covered. */
  readonly covered: ReadonlySet<string>;
  readonly played: ReadonlySet<string>;
  /** A row that broke just now: the days that would be mended, and what comes back. */
  readonly mend: { readonly missed: readonly string[]; readonly days: number } | null;
}

export function dayRow(playedAt: readonly number[], purchases: readonly { readonly itemId: string; readonly at: number }[], now = Date.now()): DayRow {
  const today = localDay(new Date(now));
  const played = new Set(playedAt.map((at) => localDay(new Date(at))));
  const covered = new Set(purchases.flatMap((p) => (p.itemId.startsWith(MEND_PREFIX) ? [p.itemId.slice(MEND_PREFIX.length)] : [])));
  const bought = purchases.filter((p) => p.itemId === FREEZE).map((p) => localDay(new Date(p.at))).sort();
  let days = 0, freezes = 0, broke: { at: string; days: number } | null = null;
  const first = [...played, ...bought].sort()[0];
  let next = 0;
  // Bounded: a clock that jumps can't make this run for ever.
  for (let day = first ?? today, i = 0; day <= today && i < 20_000; day = dayPlus(day, 1), i++) {
    if (day === GIVEN_FROM || (day > GIVEN_FROM && (day.endsWith('-01') || i === 0))) freezes = FREEZES;
    if (played.has(day)) days++;
    else if (covered.has(day)) {
      // Mended: the row holds, the day itself adds nothing.
    } else if (day !== today && days > 0) {
      if (freezes > 0) freezes--, covered.add(day);
      else (broke = { at: day, days }), (days = 0);
    }
    // One bought today is for the days after it.
    while (next < bought.length && bought[next]! <= day) next++, (freezes = Math.min(FREEZES, freezes + 1));
  }
  let mend: DayRow['mend'] = null;
  if (broke && broke.days >= MEND_FROM) {
    const missed: string[] = [];
    let day = broke.at;
    while (day < today && !played.has(day) && missed.length < 3) missed.push(day), (day = dayPlus(day, 1));
    // Only a gap of one or two days, that ended no earlier than yesterday.
    if (missed.length <= 2 && missed.at(-1)! >= dayPlus(today, -1)) mend = { missed, days: broke.days + days };
  }
  return { days, today: played.has(today), freezes, covered, played, mend };
}
export const mendPrice = (missed: number) => MEND_PRICE * missed;

