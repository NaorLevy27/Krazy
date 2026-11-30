import { buzz } from '../app/settings';
import type { AnyGameModule, Difficulty, GameResult, Seed } from '@krazy/game-sdk';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { rewardFor, type Reward } from '../app/rewards';
import { store } from '../app/store';
import { generatePuzzle } from '../worker/client';
import { useClock } from './useClock';

type Phase = 'loading' | 'playing' | 'solved';

interface History<S> {
  readonly stack: readonly S[];
  readonly index: number;
}

/**
 * Runs any GameModule: loads or generates the puzzle, keeps undo history, saves after every
 * move, and records the result once. Knows nothing about the specific game.
 */
export function useGameSession<P, S, M>(
  game: AnyGameModule,
  seed: Seed,
  difficulty: Difficulty,
  onRecorded?: () => void,
  /** Stops the clock without leaving play, e.g. while the rules are open. */
  paused = false,
) {
  const [puzzle, setPuzzle] = useState<P | null>(null);
  const [history, setHistory] = useState<History<S>>({ stack: [], index: -1 });
  const [phase, setPhase] = useState<Phase>('loading');
  /** Solved just now, in this session (not a finished game opened again). */
  const [fresh, setFresh] = useState(false);
  const [initialMs, setInitialMs] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);

  // Undo must never erase a mistake or a hint from the scoreboard.
  const peak = useRef({ mistakes: 0, hintsUsed: 0 });
  /** Nudges asked for this session: two count as one hint on the scoreboard. */
  const nudges = useRef(0);
  const [nudgeText, setNudgeText] = useState<string | null>(null);

  const clock = useClock(phase === 'playing' && !paused, initialMs);
  const state = history.index >= 0 ? (history.stack[history.index] as S) : null;

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setFresh(false);
    setResult(null);
    peak.current = { mistakes: 0, hintsUsed: 0 };
    nudges.current = 0;
    setNudgeText(null);

    (async () => {
      const saved = await store.loadGame(seed);
      if (cancelled) return;
      if (saved && saved.gameId === game.meta.id) {
        const p = game.deserializePuzzle(saved.puzzle) as P;
        const s = game.deserializeState(saved.state) as S;
        setPuzzle(p);
        setHistory({ stack: [s], index: 0 });
        setInitialMs(saved.elapsedMs);
        const r = game.competition.result(p, s, saved.elapsedMs);
        peak.current = { mistakes: r.mistakes, hintsUsed: r.hintsUsed };
        if (saved.solved) {
          setResult(r);
          setPhase('solved');
        } else {
          setPhase('playing');
        }
        return;
      }
      const raw = await generatePuzzle(game.meta.id, seed, difficulty);
      if (cancelled) return;
      const p = game.deserializePuzzle(raw) as P;
      setPuzzle(p);
      setHistory({ stack: [game.createState(p) as S], index: 0 });
      setInitialMs(0);
      setPhase('playing');
    })();

    return () => {
      cancelled = true;
    };
  }, [game, seed, difficulty]);

  const persist = useCallback(
    (p: P, s: S, solved: boolean, elapsedMs: number) =>
      store.saveGame({
        gameId: game.meta.id,
        seed,
        difficulty,
        puzzle: game.serializePuzzle(p),
        state: game.serializeState(s),
        elapsedMs,
        solved,
        updatedAt: Date.now(),
      }),
    [game, seed, difficulty],
  );

  // Save after every change, and finish exactly once when the puzzle is solved.
  useEffect(() => {
    if (!puzzle || !state || phase !== 'playing') return;
    const elapsed = clock.read();
    const r = game.competition.result(puzzle, state, elapsed);
    if (r.mistakes > peak.current.mistakes) buzz(40);
    peak.current = {
      mistakes: Math.max(peak.current.mistakes, r.mistakes),
      hintsUsed: Math.max(peak.current.hintsUsed, r.hintsUsed),
    };
    if (game.isSolved(puzzle, state) || game.isOver?.(puzzle, state)) {
      if (r.solved) buzz([20, 60, 30]);
      const final: GameResult = { ...r, ...peak.current, hintsUsed: peak.current.hintsUsed + Math.floor(nudges.current / 2) };
      const reward = rewardFor(game, difficulty, final);
      setResult(final);
      setPhase('solved');
      setFresh(true);
      void persist(puzzle, state, true, elapsed);
      void store
        .addResult({ gameId: game.meta.id, seed, difficulty, result: final, stars: reward.stars, finishedAt: Date.now() })
        .then(() => onRecorded?.());
    } else {
      void persist(puzzle, state, false, elapsed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Keep the clock saved when she leaves the app mid-puzzle.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden' && puzzle && state && phase === 'playing') {
        void persist(puzzle, state, false, clock.read());
      }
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
  const level = useRef({ state: null as unknown, n: 0, reveal: null as M | null });
  const last = useRef<{ text: (level: number) => string | null; revealMove?: M } | null>(null);
  const levelFor = (s: unknown) => {
    if (level.current.state !== s) level.current = { state: s, n: 0, reveal: null };
    return level.current;
  };

  /**
   * Shows a nudge written by the view itself (it knows where the cursor is). `text` gets the
   * level; `revealMove` is what 'show me' fills in, once three nudges did not help.
   */
  const showNudge = useCallback(
    (text: (level: number) => string | null, revealMove?: M) => {
      if (!puzzle || !state || phase !== 'playing') return;
      const lv = levelFor(state);
      const t = text(Math.min(lv.n, 2));
      if (!t) return;
      lv.n++;
      lv.reveal = revealMove ?? null;
      last.current = { text, revealMove };
      nudges.current++;
      setNudgeText(t);
    },
    [puzzle, state, phase],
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

  const reward: Reward | null = useMemo(() => (result ? rewardFor(game, difficulty, result) : null), [game, difficulty, result]);

  return useMemo(
    () => ({
      reward,
      fresh,
      phase,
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
      // 'Show me' only after three nudges at the same spot didn't help.
      canReveal: Boolean(game.hint) && phase === 'playing' && level.current.state === state && level.current.n >= 3,
      showNudge,
      moreHint,
    }),
    [reward, fresh, phase, puzzle, state, result, clock.ms, game, dispatch, undo, history.index, hint, nudgeText, reveal, showNudge, moreHint],
  );
}
