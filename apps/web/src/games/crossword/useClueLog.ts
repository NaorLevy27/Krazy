import type { CrosswordPuzzle, CrosswordState } from '@krazy/game-crossword';
import { useEffect, useRef } from 'react';
import { sendClues, type ClueLog } from '../../online/measure';

/** Longer than this on one clue is a phone put down, not a hard clue. */
const AWAY = 120_000;

/** Time, hints and mistakes, each written to the clue that was open when they happened. */
export function useClueLog(puzzle: CrosswordPuzzle, state: CrosswordState, active: number, over: boolean): void {
  const log = useRef(new Map<number, ClueLog>());
  const at = useRef({ entry: active, since: Date.now() });
  const was = useRef({ hints: state.hintsUsed, mistakes: state.mistakes });
  const latest = useRef(state);
  latest.current = state;
  const of = (i: number) => {
    let l = log.current.get(i);
    if (!l) log.current.set(i, (l = { ms: 0, hints: 0, mistakes: 0 }));
    return l;
  };
  const close = () => {
    const now = Date.now();
    of(at.current.entry).ms += Math.min(AWAY, now - at.current.since);
    at.current.since = now;
  };

  // Before the move to the next clue: a hint that finishes a word belongs to that word.
  useEffect(() => {
    const l = of(at.current.entry);
    l.hints += Math.max(0, state.hintsUsed - was.current.hints);
    l.mistakes += Math.max(0, state.mistakes - was.current.mistakes);
    was.current = { hints: state.hintsUsed, mistakes: state.mistakes };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.hintsUsed, state.mistakes]);
  useEffect(() => {
    close();
    at.current.entry = active;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  useEffect(() => {
    if (over) return;
    at.current.since = Date.now();
    return () => {
      close();
      sendClues(puzzle.entries, log.current, new Set(latest.current.done ?? []));
      log.current = new Map();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle, over]);
}
