import type { Entry } from '@krazy/game-crossword';
import { rpc, online } from './account';
import { callOpen } from './api';

/*
 * What the game measures about itself. A newcomer's way in is counted by a random id kept on
 * this phone, with no name attached; clues are added up over everyone. All of it is quiet: with
 * no connection the number is simply missing.
 */

/** Under krazy.sync, so it stays on this phone and is never copied to another. */
const DEVICE = 'krazy.sync.device';
type Step = 'open' | 'play' | 'pull' | 'join';

function device(): string | null {
  try {
    let id = localStorage.getItem(DEVICE);
    if (!id) localStorage.setItem(DEVICE, (id = crypto.randomUUID()));
    return id;
  } catch {
    return null;
  }
}

/** Already playing on this phone before any of this was counted. Asked before the first step. */
export const isVeteran = (welcomed: boolean) => {
  try {
    return welcomed && !localStorage.getItem(DEVICE);
  } catch {
    return false;
  }
};

const said = new Set<string>();
/** Once a day for each step is enough. `veteran`: was already playing before this was counted. */
export function step(name: Step, veteran = false): void {
  const day = new Date().toDateString();
  if (said.has(`${name}:${day}`)) return;
  said.add(`${name}:${day}`);
  const id = device();
  if (id && !import.meta.env.VITE_PREVIEW) void callOpen('kz_step', { p_device: id, p_step: name, p_veteran: veteran }).catch(() => undefined);
}

export interface ClueLog {
  ms: number;
  hints: number;
  mistakes: number;
}

/** The clues someone stopped at in one sitting. */
export function sendClues(entries: readonly Entry[], log: ReadonlyMap<number, ClueLog>, done: ReadonlySet<number>): void {
  if (!online().session) return;
  const rows = [...log].flatMap(([i, l]) => {
    const e = entries[i];
    // A glance on the way to another clue says nothing.
    if (!e?.tier || (l.ms < 1000 && !l.hints && !l.mistakes)) return [];
    return [{ answer: e.answer, clue: e.clue, tier: e.tier, solved: done.has(i), hints: l.hints, mistakes: l.mistakes, seconds: Math.round(l.ms / 1000) }];
  });
  if (rows.length) void rpc('kz_clues', { p_rows: rows }).catch(() => undefined);
}

export type Reason = 'wrong' | 'unclear' | 'level' | 'other';
export const reportClue = (e: Entry, reason: Reason) => rpc('kz_clue_report', { p_answer: e.answer, p_clue: e.clue, p_reason: reason });
