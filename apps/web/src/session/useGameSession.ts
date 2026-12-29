import { step } from '../online/measure';
import { variantOf, stageOf, type AnyGameModule, type Difficulty, type GameResult, type Seed } from '@krazy/game-sdk';
import type { SavedGame } from '@krazy/storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { rewardFor, type Reward } from '../app/rewards';
import { buzz } from '../app/settings';
import { sfx } from '../app/sound';
import { store } from '../app/store';
import { generatePuzzle } from '../worker/client';
import { useClock } from './useClock';

type Phase = 'loading' | 'error' | 'playing' | 'solved';

interface History<S> {
  readonly stack: readonly S[];
  readonly index: number;
}

/** Positions kept with a saved game, so undo still works after a refresh. */
const KEEP_HISTORY = 40;

export interface SessionOptions {
  onRecorded?(): void;
  /** Stops the clock without leaving play, e.g. while the rules are open. */
  readonly paused?: boolean;
  /** The first hint takes no stars: a rare companion's gift. */
  readonly spare?: boolean;
}

/** Best rating so far on a stage, over its first board and every retry. */
async function bestOnStage(gameId: string, seed: Seed, difficulty: Difficulty): Promise<number> {
  const stage = stageOf(seed);
  if (stage === null) return 0;
  const mine = (await store.results(gameId)).filter((r) => stageOf(r.seed) === stage && r.result.solved);
  return mine.reduce((best, r) => Math.max(best, r.rating ?? Math.round(r.stars / difficulty)), 0);
}

/**
 * Runs any GameModule: loads or generates the puzzle, keeps undo history, saves after every
 * move, and records the result once. Knows nothing about the specific game.
 */
export function useGameSession<P, S, M>(game: AnyGameModule, seed: Seed, difficulty: Difficulty, { onRecorded, paused = false, spare = false }: SessionOptions = {}) {
  const spareRef = useRef(spare);
  spareRef.current = spare;
  const [puzzle, setPuzzle] = useState<P | null>(null);
  const [history, setHistory] = useState<History<S>>({ stack: [], index: -1 });
  const [phase, setPhase] = useState<Phase>('loading');
  const [attempt, setAttempt] = useState(0);
  /** Why the board could not be made, as far as can be told. */
  const [failure, setFailure] = useState<'offline' | 'slow' | 'other'>('other');
  /** Solved just now, in this session (not a finished game opened again). */
  const [fresh, setFresh] = useState(false);
  const [initialMs, setInitialMs] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  /** Stars this game added: a replayed stage pays only what it improved. */
  const [paid, setPaid] = useState<number | null>(null);

  // Undo must never erase a mistake or a hint from the scoreboard.
  const peak = useRef({ mistakes: 0, hintsUsed: 0 });
  /** Nudges asked for on this puzzle: two count as one hint on the scoreboard. */
  const nudges = useRef(0);
  const [nudgeText, setNudgeText] = useState<string | null>(null);

  const clock = useClock(phase === 'playing' && !paused, initialMs);
  const state = history.index >= 0 ? (history.stack[history.index] as S) : null;

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setFresh(false);
    setResult(null);
    setPaid(null);
    peak.current = { mistakes: 0, hintsUsed: 0 };
    nudges.current = 0;
    setNudgeText(null);

    const restore = (saved: SavedGame) => {
      const p = game.deserializePuzzle(saved.puzzle) as P;
      const s = game.deserializeState(saved.state) as S;
      const r = game.competition.result(p, s, saved.elapsedMs);
      let before: S[] = [];
      try {
        before = (saved.history ?? []).map((raw) => game.deserializeState(raw) as S);
      } catch {
        // Undo starts from here instead.
      }
      peak.current = { mistakes: Math.max(r.mistakes, saved.peak?.mistakes ?? 0), hintsUsed: Math.max(r.hintsUsed, saved.peak?.hintsUsed ?? 0) };
      nudges.current = saved.nudges ?? 0;
      setPuzzle(p);
      setHistory({ stack: [...before, s], index: before.length });
      setInitialMs(saved.elapsedMs);
      if (saved.solved) setResult(saved.result ?? r);
      setPhase(saved.solved ? 'solved' : 'playing');
    };

    (async () => {
      const saved = await store.loadGame(seed).catch(() => undefined);
      if (cancelled) return;
      if (saved && saved.gameId === game.meta.id) {
        try {
          return restore(saved);
        } catch {
          // A damaged save: the same seed deals the same board, so start it over.
        }
      }
      const raw = await generatePuzzle(game.meta.id, seed, difficulty);
      if (cancelled) return;
      const p = game.deserializePuzzle(raw) as P;
      setPuzzle(p);
      setHistory({ stack: [game.createState(p) as S], index: 0 });
      setInitialMs(0);
      setPhase('playing');
    })().catch((e: unknown) => {
      if (cancelled) return;
      setFailure(e instanceof Error && /too long/.test(e.message) ? 'slow' : navigator.onLine === false ? 'offline' : 'other');
      setPhase('error');
    });

    return () => {
      cancelled = true;
    };
  }, [game, seed, difficulty, attempt]);

  const persist = useCallback(
    (p: P, s: S, elapsedMs: number, finished?: GameResult) =>
      store
        .saveGame({
          gameId: game.meta.id,
          seed,
          difficulty,
          puzzle: game.serializePuzzle(p),
          state: game.serializeState(s),
          elapsedMs,
          solved: Boolean(finished),
          won: finished?.solved,
          result: finished,
          peak: { ...peak.current },
          nudges: nudges.current,
          history: finished ? [] : historyRef.current.map((h) => game.serializeState(h)),
          updatedAt: Date.now(),
        })
        // Storage off or full: the game goes on, it just won't be there after a refresh.
        .catch(() => undefined),
    [game, seed, difficulty],
  );
  const historyRef = useRef<readonly S[]>([]);
  historyRef.current = history.stack.slice(Math.max(0, history.index - KEEP_HISTORY), Math.max(0, history.index));

  // Save after every change, and finish exactly once when the puzzle is solved.
  useEffect(() => {
    if (!puzzle || !state || phase !== 'playing') return;
    const elapsed = clock.read();
    const r = game.competition.result(puzzle, state, elapsed);
    if (r.mistakes > peak.current.mistakes) {
      buzz(40);
      sfx.miss();
    }
    peak.current = {
      mistakes: Math.max(peak.current.mistakes, r.mistakes),
      hintsUsed: Math.max(peak.current.hintsUsed, r.hintsUsed),
    };
    if (game.isSolved(puzzle, state) || game.isOver?.(puzzle, state)) {
      if (r.solved) {
        buzz([20, 60, 30]);
        sfx.win();
      }
      const final: GameResult = { ...r, ...peak.current, hintsUsed: peak.current.hintsUsed + Math.floor(nudges.current / 2) };
      const reward = rewardFor(game, difficulty, final, seed, spareRef.current);
      setResult(final);
      setPhase('solved');
      setFresh(true);
      void (async () => {
        await persist(puzzle, state, elapsed, final);
        const best = await bestOnStage(game.meta.id, seed, difficulty).catch(() => 0);
        // A match pays once, by its outcome (see online/score.ts), not board by board.
        const stars = seed.startsWith('duel:') ? 0 : variantOf(seed) > 0 || best > 0 ? Math.max(0, reward.rating - best) * reward.multiplier : reward.stars;
        setPaid(stars);
        await store.addResult({ gameId: game.meta.id, seed, difficulty, result: final, stars, rating: reward.rating, finishedAt: Date.now() });
        step('play');
        onRecorded?.();
      })().catch(() => undefined);
    } else {
      void persist(puzzle, state, elapsed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Keep the clock saved when she leaves the app mid-puzzle.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden' && puzzle && state && phase === 'playing') void persist(puzzle, state, clock.read());
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [puzzle, state, phase, persist, clock]);

  const dispatch = useCallback(
    (move: M) => {
      if (!puzzle || phase !== 'playing') return;
      setHistory((h) => {
        const current = h.stack[h.index] as S;
        const next = game.applyMove(puzzle, current, move) as S;
        if (next === current) return h;
        // A refused word is a message, not a step: undo shouldn't stop at it.
        if (game.isStep && !game.isStep(current, next)) return { stack: [...h.stack.slice(0, h.index), next], index: h.index };
        return { stack: [...h.stack.slice(0, h.index + 1), next], index: h.index + 1 };
      });
    },
    [game, puzzle, phase],
  );

  const undo = useCallback(() => {
    if (phase !== 'playing') return;
    setHistory((h) => (h.index > 0 ? { ...h, index: h.index - 1 } : h));
  }, [phase]);

  /** The real hint: may fill something in. Offered only after a nudge, or where a game has none. */
  const reveal = useCallback(() => {
    setNudgeText(null);
    if (!puzzle || !state || !game.hint) return;
    const move = (level.current.state === state && level.current.reveal) || (game.hint(puzzle, state) as M | null);
    if (move) dispatch(move);
  }, [game, puzzle, state, dispatch]);

  // Nudges asked at this very position: each says a little more. A move starts over.
  const level = useRef({ state: null as unknown, n: 0, reveal: null as M | null, done: false, said: '' });
  const last = useRef<{ text: (level: number) => string | null; revealMove?: M } | null>(null);
  const levelFor = (s: unknown) => {
    if (level.current.state !== s) level.current = { state: s, n: 0, reveal: null, done: false, said: '' };
    return level.current;
  };

  /**
   * Shows a nudge written by the view itself (it knows where the cursor is). `text` gets the
   * level; `revealMove` is what 'show me' fills in. A nudge that has nothing new to add is
   * never charged: it goes straight to offering 'show me'. `free` marks plain guidance.
   */
  const showNudge = useCallback(
    (text: (level: number) => string | null, revealMove?: M, free = false) => {
      if (!puzzle || !state || phase !== 'playing') return;
      const lv = levelFor(state);
      let t: string | null = null;
      // Skip over levels that repeat what was already said here.
      for (; lv.n <= 2; lv.n++) {
        t = text(lv.n);
        if (t && t !== lv.said) break;
        t = null;
      }
      lv.reveal = revealMove ?? null;
      last.current = { text, revealMove };
      if (!t) {
        lv.done = true;
        setNudgeText(lv.said || 'אין עוד מה להוסיף כאן. אפשר לבקש ״להראות לי״.');
        return;
      }
      lv.said = t;
      lv.n++;
      if (lv.n > 2) lv.done = true;
      if (!free) nudges.current++;
      setNudgeText(t);
      void persist(puzzle, state, clock.read());
    },
    [puzzle, state, phase, persist, clock],
  );
  /** 'Another hint': the same source as the last nudge, one level up. */
  const moreHint = useCallback(() => {
    if (last.current) showNudge(last.current.text, last.current.revealMove);
  }, [showNudge]);

  /** The hint button: a nudge in the right direction, never the answer; it says more each time. */
  const hint = useCallback(() => {
    if (!puzzle || !state || phase !== 'playing') return;
    if (game.nudge) {
      showNudge((lv) => game.nudge!(puzzle, state, lv));
      return;
    }
    // A game whose own hint is already only a pointer (trivia's two removed answers, the
    // order of magnitude, a memory game's glimpse) uses it directly.
    reveal();
  }, [game, puzzle, state, phase, reveal, showNudge]);

  const reward: Reward | null = useMemo(() => (result ? rewardFor(game, difficulty, result, seed, spareRef.current) : null), [game, difficulty, result, seed]);

  return useMemo(
    () => ({
      reward,
      paid,
      fresh,
      phase,
      failure,
      puzzle,
      state,
      result,
      elapsedMs: phase === 'solved' && result ? result.timeMs : clock.ms,
      progress: puzzle && state ? game.competition.progress(puzzle, state) : 0,
      dispatch,
      undo,
      canUndo: history.index > 0 && phase === 'playing',
      hint,
      canHint: Boolean(game.hint || game.nudge) && phase === 'playing',
      nudgeText,
      closeNudge: () => setNudgeText(null),
      reveal,
      // 'Show me' once the nudges at this spot are used up.
      canReveal: Boolean(game.hint) && phase === 'playing' && level.current.state === state && level.current.done,
      showNudge,
      moreHint,
      retry: () => setAttempt((n) => n + 1),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reward, paid, fresh, phase, failure, puzzle, state, result, clock.ms, game, dispatch, undo, history.index, hint, nudgeText, reveal, showNudge, moreHint],
  );
}
