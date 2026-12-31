import type { Difficulty } from '@krazy/game-sdk';
import { randomSeed } from '@krazy/game-sdk';
import { formatClock } from '@krazy/ui';
import { lengthOf } from '../online/length';
import { playPath } from '../session/challenge';
import { freshSeed } from '../worker/client';
import { ghostOf, startRace } from './ghosts';
import { registry } from './games';
import { recordAt, type Records } from './records';

/*
 * The quick game: one short board, alone. There is nobody else in it, no bot either: with a record
 * at this level its ghost runs along, and without one there is a first record to set.
 */
export interface Quick {
  readonly game: string;
  readonly d: Difficulty;
  /** The time to beat, when there is one. */
  readonly ms: number | null;
}
let next: Quick | null = null, before: readonly string[] = [];
export function pickQuick(records: Records, d: Difficulty, random: () => number = Math.random): Quick {
  if (next?.d === d) return { ...next, ms: recordAt(records, next.game, d)?.ms ?? null };
  const all = registry.list().map((g) => g.meta.id).filter((id) => lengthOf(id) === 'short'), open = all.filter((id) => !before.includes(id));
  // Half the time one with a ghost to race, when there are any.
  const raced = open.filter((id) => recordAt(records, id, d)), from = raced.length && random() < 0.5 ? raced : open;
  const game = from[Math.floor(random() * from.length)]!;
  next = { game, d, ms: recordAt(records, game, d)?.ms ?? null };
  return next;
}
export const quickLine = (q: Quick): string => `${registry.get(q.game).meta.name} · ${q.ms ? `לנצח את השיא שלי, ${formatClock(q.ms)}` : 'לבד, לקבוע שיא'}`;
/** Deals the board, sets the ghost off, and says where to go. */
export async function startQuick(q: Quick): Promise<string> {
  before = [q.game, ...before].slice(0, 3);
  next = null;
  const seed = await freshSeed(q.game, q.d).catch(() => randomSeed(q.game));
  if (q.ms) {
    const own = ghostOf(q.game, q.d);
    startRace({ game: q.game, d: q.d, ms: q.ms, p: own?.ms === q.ms ? own.p : [[100, 100]], who: 'השיא שלי', mine: true });
  }
  return playPath(q.game, seed, q.d);
}
