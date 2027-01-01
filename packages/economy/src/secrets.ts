import { localDay } from '@krazy/game-sdk';
import { GROUPS } from './tour';

/*
 * One secret a month: something to wear that is not in any shop, for doing something in the games
 * that only a riddle tells of. Whoever does it gets it at once; whoever does not, is not told what
 * it was. It bears the month it was found in, and that month does not come back.
 */
export interface SecretRow {
  readonly gameId: string;
  readonly difficulty: number;
  readonly finishedAt: number;
  readonly result: { readonly solved: boolean; readonly mistakes?: number; readonly hintsUsed?: number };
}
export interface Secret {
  readonly wear: string;
  readonly riddle: string;
  /** `rows`: the month's games, the oldest first. */
  readonly done: (rows: readonly SecretRow[]) => boolean;
}
const clean = (r: SecretRow) => r.result.solved && !r.result.mistakes && !r.result.hintsUsed;
const perDay = (rows: readonly SecretRow[]) => {
  const days = new Map<string, SecretRow[]>();
  for (const r of rows) if (r.result.solved) days.set(localDay(new Date(r.finishedAt)), [...(days.get(localDay(new Date(r.finishedAt))) ?? []), r]);
  return [...days.values()];
};
export const SECRETS: readonly Secret[] = [
  { wear: 'secret-moon', riddle: 'שלושה שונים, זה אחרי זה, ואף אחד מהם לא התלכלך.', done: (rows) => rows.some((_, i) => i > 1 && [rows[i]!, rows[i - 1]!, rows[i - 2]!].every(clean) && new Set([rows[i]!.gameId, rows[i - 1]!.gameId, rows[i - 2]!.gameId]).size === 3) },
  { wear: 'secret-shadow', riddle: 'מי שפגש היום את הבוקר וגם את הערב.', done: (rows) => perDay(rows).some((d) => d.some((r) => new Date(r.finishedAt).getHours() < 9 && new Date(r.finishedAt).getHours() >= 5) && d.some((r) => new Date(r.finishedAt).getHours() >= 21)) },
  { wear: 'secret-phoenix', riddle: 'ליפול, ומיד לקום באותו מקום, מושלם.', done: (rows) => rows.some((r, i) => i > 0 && clean(r) && !rows[i - 1]!.result.solved && rows[i - 1]!.gameId === r.gameId) },
  { wear: 'secret-code', riddle: 'אותה דלת, שלוש מדרגות, יום אחד.', done: (rows) => perDay(rows).some((d) => d.some((r) => new Set(d.filter((x) => x.gameId === r.gameId).map((x) => x.difficulty)).size >= 3)) },
  { wear: 'secret-comet', riddle: 'לבקר ביום אחד בכל ששת החדרים.', done: (rows) => perDay(rows).some((d) => GROUPS.every((g) => d.some((r) => (g.games as readonly string[]).includes(r.gameId)))) },
  { wear: 'secret-storm', riddle: 'בקומה הכי גבוהה, בלי לטעות ובלי לשאול.', done: (rows) => rows.some((r) => clean(r) && r.difficulty >= 5) },
];
export const secretOf = (month: string): Secret => SECRETS[(Number(month.slice(5)) - 1) % SECRETS.length]!;
export const secretId = (month: string) => `secret:${month}`;
/** Whether the month's secret was found. */
export function foundSecret(month: string, results: readonly SecretRow[]): boolean {
  return secretOf(month).done(results.filter((r) => localDay(new Date(r.finishedAt)).startsWith(month)).sort((a, b) => a.finishedAt - b.finishedAt));
}

/* ---------- the week on the stage ---------- */

export const EVENT_COINS = 1_500, EVENT_TICKETS = 40, EVENT_LEVEL = 2;
export const eventId = (week: string) => `event:${week}`;
/** What opens with machines of one's own. */
/** Or with so much heat, whatever machines there are. */
export const WING_LEVEL = { neon: 18, gold: 60 } as const;
export const WING_AT = { neon: 3, gold: 8, roof: 14 } as const;
/** The machine turns to gold: the highest badge, and a solve at every level. */
export const isGolden = (rank: number, levels: ReadonlySet<number>) => rank >= 4 && [1, 2, 3, 4, 5].every((d) => levels.has(d));
