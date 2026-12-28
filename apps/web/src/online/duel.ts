import type { Difficulty, GameResult } from '@krazy/game-sdk';
import { useCallback, useEffect, useRef, useState } from 'react';
import { registry } from '../app/games';
import { store } from '../app/store';
import { playPath } from '../session/challenge';
import { generatePuzzle } from '../worker/client';
import { noteTime, rpc, serverNow, useOnline, type Duel } from './account';

export const duelSeed = (id: string) => `duel:${id}`;
export const duelId = (seed: string | null) => (seed?.startsWith('duel:') ? seed.slice(5) : null);
export const duelPath = (d: Pick<Duel, 'id' | 'gameId' | 'difficulty'>) => playPath(d.gameId, duelSeed(d.id), d.difficulty);

/** Invites a friend to race on a board made here; both players get that very board. */
export async function challenge(friend: string, gameId: string, difficulty: Difficulty): Promise<Duel> {
  const seed = `free:${gameId}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const puzzle = await generatePuzzle(gameId, seed, difficulty);
  return rpc<Duel>('kz_duel_new', { p_friend: friend, p_game: gameId, p_difficulty: difficulty, p_puzzle: puzzle });
}

export const answerDuel = (id: string, accept: boolean) => rpc<void>('kz_duel_answer', { p_duel: id, p_accept: accept });

/** Puts the duel's board in the store, untouched, so the ordinary play screen opens it. */
async function layBoard(d: Duel): Promise<void> {
  const seed = duelSeed(d.id);
  if (!d.puzzle || (await store.loadGame(seed))) return;
  const game = registry.get(d.gameId);
  const puzzle = game.deserializePuzzle(d.puzzle);
  await store.saveGame({ gameId: d.gameId, seed, difficulty: d.difficulty, puzzle: d.puzzle, state: game.serializeState(game.createState(puzzle)), elapsedMs: 0, solved: false, updatedAt: Date.now() });
}

export interface DuelView {
  readonly duel: Duel | null;
  readonly failed: boolean;
  readonly boardReady: boolean;
  /** Milliseconds to the start; 0 once the race is on, null while waiting for the other side. */
  readonly startsIn: number | null;
  readonly me: string;
  report(progress: number): void;
  finish(result: GameResult, progress: number): void;
  giveUp(): Promise<void>;
  cancel(): Promise<void>;
}

/** Follows one duel: the other side's progress about once a second, and mine sent as it changes. */
export function useDuel(id: string | null): DuelView {
  const { session } = useOnline();
  const me = session?.id ?? '';
  const [duel, setDuel] = useState<Duel | null>(null);
  const [failed, setFailed] = useState(false);
  const [boardReady, setBoardReady] = useState(false);
  const [now, setNow] = useState(serverNow);
  const take = useCallback((d: Duel) => {
    noteTime(d.now);
    setFailed(false);
    setDuel((was) => ({ ...d, puzzle: d.puzzle ?? was?.puzzle }));
  }, []);

  useEffect(() => {
    if (!id || !me) return;
    let live = true;
    void rpc<Duel>('kz_duel', { p_duel: id, p_puzzle: true })
      .then(async (d) => {
        await layBoard(d);
        if (!live) return;
        take(d);
        setBoardReady(true);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [id, me, take]);

  // What still has to reach the server. A dropped connection only delays it.
  const last = useRef(0);
  const sentProgress = useRef(-1);
  const final = useRef<{ result: GameResult; progress: number; sent: boolean } | null>(null);
  const over = duel?.status === 'declined' || duel?.status === 'cancelled';
  const bothDone = duel ? Object.values(duel.players).every((p) => p.finishedAt !== null) : false;
  const settled = over || (duel?.status === 'done' && bothDone);

  useEffect(() => {
    if (!id || !boardReady || settled) return;
    let live = true, busy = false;
    const beat = async () => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const f = final.current;
        if (f && !f.sent) {
          const d = await rpc<Duel>('kz_duel_report', {
            p_duel: id, p_progress: f.progress, p_finished: true, p_solved: f.result.solved, p_score: f.result.score ?? null, p_time_ms: Math.round(f.result.timeMs),
          });
          f.sent = true;
          if (live) take(d);
        } else if (!f && Math.abs(last.current - sentProgress.current) > 0.004 && started.current) {
          const p = last.current;
          const d = await rpc<Duel>('kz_duel_report', { p_duel: id, p_progress: p });
          sentProgress.current = p;
          if (live) take(d);
        } else {
          const d = await rpc<Duel>('kz_duel', { p_duel: id });
          if (live) take(d);
        }
      } catch {
        // Tries again with the next beat.
      } finally {
        busy = false;
      }
    };
    void beat();
    poke.current = () => void beat();
    const timer = window.setInterval(() => void beat(), 1100);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [id, boardReady, settled, take]);
  const poke = useRef<() => void>(() => undefined);

  const startAt = duel?.startAt ? new Date(duel.startAt).getTime() : null;
  const startsIn = startAt === null ? null : Math.max(0, startAt - now);
  const started = useRef(false);
  started.current = startsIn === 0;
  useEffect(() => {
    if (startAt === null || startsIn === 0) return;
    const t = window.setInterval(() => setNow(serverNow()), 100);
    return () => window.clearInterval(t);
  }, [startAt, startsIn]);

  return {
    duel,
    failed,
    boardReady,
    startsIn,
    me,
    report: useCallback((p: number) => void (last.current = p), []),
    finish: useCallback((result: GameResult, progress: number) => {
      if (final.current) return;
      final.current = { result, progress: result.solved ? 1 : progress, sent: false };
      poke.current();
    }, []),
    giveUp: useCallback(async () => {
      if (id) take(await rpc<Duel>('kz_duel_report', { p_duel: id, p_progress: last.current, p_give_up: true }));
    }, [id, take]),
    cancel: useCallback(async () => {
      if (id) await answerDuel(id, false);
    }, [id]),
  };
}
