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

/**
 * How many boards a match has: three quick ones, or fewer of the longer games. Nobody is knocked
 * out: a board that was not solved simply doesn't count, and the next one opens.
 */
const boardsFor = (minutes: number) => (minutes <= 3 ? 3 : minutes <= 5 ? 2 : 1);

/** Challenges a friend on boards made here; both players get those very boards, in the same order. */
export async function challenge(friend: string, gameId: string, difficulty: Difficulty, mode: 'live' | 'turns' = 'live'): Promise<Duel> {
  const game = registry.get(gameId);
  const boards: string[] = [];
  for (let tries = 0; boards.length < boardsFor(game.meta.minutes); tries++) {
    const raw = await generatePuzzle(gameId, `free:${gameId}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, difficulty);
    const board = game.endless ? game.serializePuzzle(game.endless(game.deserializePuzzle(raw))) : raw;
    if (!boards.includes(board) || tries > 8) boards.push(board);
  }
  const puzzle = JSON.stringify({ boards });
  return rpc<Duel>('kz_duel_new', { p_friend: friend, p_game: gameId, p_difficulty: difficulty, p_puzzle: puzzle, p_mode: mode });
}

/** A game for people who don't want to choose: short, and not the one they just played. */
export function surprise(last?: string): string {
  const quick = registry.list().filter((g) => g.meta.minutes <= 3 && g.meta.id !== last);
  return quick[Math.floor(Math.random() * quick.length)]!.meta.id;
}

export const EMOTES = ['😂', '😎', '🔥', '😱', '👏', '❤️', '😜', '🙈'] as const;

export const answerDuel = (id: string, accept: boolean) => rpc<void>('kz_duel_answer', { p_duel: id, p_accept: accept });

export const boardSeed = (id: string, i: number) => (i ? `${duelSeed(id)}~${i}` : duelSeed(id));

/** Puts the match's boards in the store, untouched, so the ordinary play screen opens them. Says what was already played. */
async function layBoards(d: Duel): Promise<{ begun: boolean; total: number; tally: Tally }> {
  const game = registry.get(d.gameId);
  const boards = d.puzzle ? boardsOf(d.puzzle) : [];
  let begun = false, tally = EMPTY;
  for (const [i, raw] of boards.entries()) {
    const seed = boardSeed(d.id, i);
    const saved = await store.loadGame(seed);
    if (!saved) {
      const puzzle = game.deserializePuzzle(raw);
      await store.saveGame({ gameId: d.gameId, seed, difficulty: d.difficulty, puzzle: raw, state: game.serializeState(game.createState(puzzle)), elapsedMs: 0, solved: false, updatedAt: Date.now() });
      continue;
    }
    if (saved.elapsedMs > 0 || saved.solved) begun = true;
    if (saved.solved && tally.played === i) {
      const puzzle = game.deserializePuzzle(saved.puzzle), state = game.deserializeState(saved.state);
      tally = addTo(tally, saved.result ?? game.competition.result(puzzle, state, saved.elapsedMs), game.competition.progress(puzzle, state));
    }
  }
  return { begun, total: Math.max(1, boards.length), tally };
}

const boardsOf = (puzzle: string): readonly string[] => {
  const p = JSON.parse(puzzle) as { boards?: unknown };
  return p && Array.isArray(p.boards) ? (p.boards as string[]) : [puzzle];
};

/** What a player has done so far in a match, over its boards. */
interface Tally {
  /** Boards finished, solved or not. */
  readonly played: number;
  readonly solved: number;
  /** Points in games that count them; else how far the unsolved boards got. Breaks ties only. */
  readonly extra: number;
  readonly timeMs: number;
  /** The game counts points: solving isn't the end of the story, so nobody wins before both are through. */
  readonly points: boolean;
}
const EMPTY: Tally = { played: 0, solved: 0, extra: 0, timeMs: 0, points: false };
const addTo = (t: Tally, r: GameResult, progress: number): Tally => ({
  played: t.played + 1,
  solved: t.solved + (r.solved ? 1 : 0),
  extra: t.extra + (r.score ?? (r.solved ? 0 : Math.round(progress * 1000))),
  timeMs: t.timeMs + r.timeMs,
  points: t.points || r.score !== undefined,
});

/** Solved boards count first; the rest only breaks ties. */
const SCORE_UNIT = 100_000;
const scoreOf = (t: Tally) => t.solved * SCORE_UNIT + Math.min(SCORE_UNIT - 1, t.extra);
export const solvedIn = (score: number | null) => Math.floor((score ?? 0) / SCORE_UNIT);

export interface DuelView {
  readonly duel: Duel | null;
  readonly failed: boolean;
  readonly boardReady: boolean;
  /** Milliseconds to the start; 0 once the race is on, null while waiting for the other side. */
  readonly startsIn: number | null;
  readonly me: string;
  /** In turns: my clock has started (now, or on an earlier visit). */
  readonly begun: boolean;
  begin(): void;
  emote(e: string): void;
  /** The board being played, from 0, out of how many. */
  readonly at: number;
  readonly total: number;
  readonly solved: number;
  /** I am through with every board. */
  readonly through: boolean;
  /** The result card, once there is one: closed to look at the board, or to play on. */
  readonly cardOpen: boolean;
  showCard(open: boolean): void;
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
  const [begun, setBegun] = useState(false);
  const [total, setTotal] = useState(1);
  const [tally, setTally] = useState<Tally>(EMPTY);
  const [at, setAt] = useState(0);
  const [cardOpen, setCardOpen] = useState(true);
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
        const laid = await layBoards(d);
        if (!live) return;
        setTotal(laid.total);
        setTally(laid.tally);
        setAt(Math.min(laid.tally.played, laid.total - 1));
        last.current = laid.tally.solved / laid.total;
        // Finished here, but the last word may never have reached the server.
        if (laid.tally.played >= laid.total && !d.players[me]?.finishedAt) final.current = { tally: laid.tally, sent: false };
        setBegun(laid.begun || !!d.players[me]?.finishedAt);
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
  const final = useRef<{ tally: Tally; sent: boolean } | null>(null);
  const over = duel?.status === 'declined' || duel?.status === 'cancelled';
  const bothDone = duel ? Object.values(duel.players).every((p) => p.finishedAt !== null) : false;
  /** Nothing races the clock: a match in turns, or one that is over and only reactions still come in. */
  const slow = duel?.mode === 'turns' || (duel?.status === 'done' && bothDone);

  useEffect(() => {
    if (!id || !boardReady || over) return;
    let live = true, busy = false;
    const beat = async () => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const f = final.current;
        if (f && !f.sent) {
          const d = await rpc<Duel>('kz_duel_report', {
            p_duel: id, p_progress: f.tally.solved / total, p_finished: true, p_solved: !f.tally.points && f.tally.solved === total, p_score: scoreOf(f.tally), p_time_ms: Math.round(f.tally.timeMs),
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
    const timer = window.setInterval(() => void beat(), slow ? 4000 : 1100);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [id, boardReady, over, slow, total, take]);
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
    begun,
    begin: useCallback(() => setBegun(true), []),
    emote: useCallback((e: string) => void (id && rpc('kz_duel_emote', { p_duel: id, p_emote: e }).catch(() => undefined)), [id]),
    at,
    total,
    solved: tally.solved,
    through: tally.played >= total,
    cardOpen,
    showCard: setCardOpen,
    report: useCallback((p: number) => {
      // Only for the board on the table: a finished one is already in the tally.
      if (tally.played === at) last.current = (tally.solved + p) / total;
    }, [tally, at, total]),
    finish: useCallback((result: GameResult, progress: number) => {
      if (tally.played !== at) return;
      const now = addTo(tally, result, progress);
      setTally(now);
      last.current = now.solved / total;
      if (now.played >= total) {
        final.current = { tally: now, sent: false };
        poke.current();
      } else window.setTimeout(() => setAt(at + 1), 1700);
    }, [tally, at, total]),
    giveUp: useCallback(async () => {
      if (id) take(await rpc<Duel>('kz_duel_report', { p_duel: id, p_progress: last.current, p_give_up: true }));
    }, [id, take]),
    cancel: useCallback(async () => {
      if (id) await answerDuel(id, false);
    }, [id]),
  };
}
