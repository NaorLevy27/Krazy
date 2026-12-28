import type { Difficulty, GameResult } from '@krazy/game-sdk';
import { useCallback, useEffect, useRef, useState } from 'react';
import { registry } from '../app/games';
import { store } from '../app/store';
import { playPath } from '../session/challenge';
import { generatePuzzle } from '../worker/client';
import { ROUND_MAX, pointsOf, prize, roundOf, timeOf, type Outcome, type Round } from './score';
import { noteTime, rpc, serverNow, useOnline, type Duel } from './account';

export const duelSeed = (id: string) => `duel:${id}`;
export const duelId = (seed: string | null) => (seed?.startsWith('duel:') ? seed.slice(5) : null);
export const duelPath = (d: Pick<Duel, 'id' | 'gameId' | 'difficulty'>) => playPath(d.gameId, duelSeed(d.id), d.difficulty);

/**
 * How many rounds a match has: three quick boards, or fewer of the longer games. Nobody is knocked
 * out: a board that was not solved gives fewer points, and the next one opens.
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

/** How a finished match came out for a player, and the stars it pays each side. */
export function outcomeOf(d: Duel, me: string): { mine: Outcome; stars: number; rivalStars: number } {
  const a = d.players[me], b = d.players[d.rival.id];
  const mine: Outcome = d.winner === me ? 'won' : d.winner ? 'lost' : 'draw';
  const theirs: Outcome = mine === 'won' ? 'lost' : mine === 'lost' ? 'won' : 'draw';
  const quit = a?.gaveUp ? 'me' : b?.gaveUp ? 'rival' : null;
  return {
    mine,
    stars: prize(a?.score ?? 0, d.difficulty, mine, quit),
    rivalStars: prize(b?.score ?? 0, d.difficulty, theirs, quit === 'me' ? 'rival' : quit === 'rival' ? 'me' : null),
  };
}

export const boardSeed = (id: string, i: number) => (i ? `${duelSeed(id)}~${i}` : duelSeed(id));

/** Puts the match's boards in the store, untouched, so the ordinary play screen opens them. Says what was already played. */
async function layBoards(d: Duel): Promise<{ begun: boolean; total: number; rounds: Round[] }> {
  const game = registry.get(d.gameId);
  const boards = d.puzzle ? boardsOf(d.puzzle) : [];
  let begun = false;
  const rounds: Round[] = [];
  for (const [i, raw] of boards.entries()) {
    const seed = boardSeed(d.id, i);
    const saved = await store.loadGame(seed);
    if (!saved) {
      const puzzle = game.deserializePuzzle(raw);
      await store.saveGame({ gameId: d.gameId, seed, difficulty: d.difficulty, puzzle: raw, state: game.serializeState(game.createState(puzzle)), elapsedMs: 0, solved: false, updatedAt: Date.now() });
      continue;
    }
    if (saved.elapsedMs > 0 || saved.solved) begun = true;
    if (saved.solved && rounds.length === i) {
      const puzzle = game.deserializePuzzle(saved.puzzle), state = game.deserializeState(saved.state);
      rounds.push(roundOf(game.meta, d.difficulty, saved.result ?? game.competition.result(puzzle, state, saved.elapsedMs), game.competition.progress(puzzle, state)));
    }
  }
  return { begun, total: Math.max(1, boards.length), rounds };
}

const boardsOf = (puzzle: string): readonly string[] => {
  const p = JSON.parse(puzzle) as { boards?: unknown };
  return p && Array.isArray(p.boards) ? (p.boards as string[]) : [puzzle];
};

/** Once one side of a live match is through, the other has this long. */
const LAST_MS = 60_000;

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
  /** My finished rounds, and all my points with what the open board is worth so far. */
  readonly rounds: readonly Round[];
  readonly points: number;
  /** Time left to finish, once the other side of a live match has; else null. */
  readonly left: number | null;
  /** The minute ran out on an open board. */
  readonly timedOut: boolean;
  /** I am through with every board. */
  readonly through: boolean;
  /** The result card, once there is one: closed to look at the board, or to play on. */
  readonly cardOpen: boolean;
  showCard(open: boolean): void;
  report(result: Pick<GameResult, 'score' | 'timeMs'>, progress: number): void;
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
  const [rounds, setRounds] = useState<readonly Round[]>([]);
  /** What the open board would be worth if it stopped here. */
  const [open, setOpen] = useState<Round | null>(null);
  const [timedOut, setTimedOut] = useState(false);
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
        const done = d.players[me]?.finishedAt;
        // Closed by the clock on an earlier visit: the server has the last word on it.
        const mine = done && d.players[me]?.rounds?.length ? d.players[me]!.rounds! : laid.rounds;
        setRounds(mine);
        setTimedOut(!!done && laid.rounds.length < laid.total);
        setAt(Math.min(laid.rounds.length, laid.total - 1));
        last.current = pointsOf(mine);
        // Finished here, but the last word may never have reached the server.
        if (laid.rounds.length >= laid.total && !done) final.current = { rounds: laid.rounds, sent: false };
        setBegun(laid.begun || !!done);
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
  const final = useRef<{ rounds: readonly Round[]; sent: boolean } | null>(null);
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
            p_duel: id, p_progress: Math.min(1, pointsOf(f.rounds) / (ROUND_MAX * total)), p_finished: true, p_solved: f.rounds.every((x) => x.solved), p_score: pointsOf(f.rounds), p_time_ms: timeOf(f.rounds), p_rounds: f.rounds,
          });
          f.sent = true;
          if (live) take(d);
        } else if (!f && last.current !== sentProgress.current && started.current) {
          const p = last.current;
          const d = await rpc<Duel>('kz_duel_report', { p_duel: id, p_progress: Math.min(1, p / (ROUND_MAX * total)), p_score: p });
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

  // The other side is through: a minute to finish, then whatever is on the board counts.
  const rivalDone = duel && duel.mode !== 'turns' && duel.status === 'playing' ? duel.players[duel.rival.id]?.finishedAt : null;
  const through = rounds.length >= total || timedOut;
  const deadline = rivalDone && !through && begunLive(startsIn) ? new Date(rivalDone).getTime() + LAST_MS : null;
  const [left, setLeft] = useState<number | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (deadline === null) return setLeft(null);
    const tick = () => {
      const ms = deadline - serverNow();
      setLeft(Math.max(0, ms));
      if (ms > 0 || final.current) return;
      const all = rounds.length === at && openRef.current ? [...rounds, openRef.current] : [...rounds];
      while (all.length < total) all.push({ base: 0, speed: 0, ms: 0, solved: false });
      setRounds(all);
      setTimedOut(true);
      final.current = { rounds: all, sent: false };
      poke.current();
    };
    tick();
    const t = window.setInterval(tick, 250);
    return () => window.clearInterval(t);
  }, [deadline, rounds, at, total]);

  const meta = duel ? registry.get(duel.gameId).meta : null;
  const level = duel?.difficulty ?? 3;
  const partial = rounds.length === at && !through ? (open?.base ?? 0) : 0;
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
    rounds,
    points: pointsOf(rounds) + partial,
    left,
    timedOut,
    through,
    cardOpen,
    showCard: setCardOpen,
    report: useCallback(
      (result, progress) => {
        // Only for the board on the table: a finished one is already counted.
        if (!meta || rounds.length !== at) return;
        // Speed is earned by finishing: an open board shows what it is worth without it.
        const r = { ...roundOf(meta, level, { ...result, solved: false }, progress), speed: 0 };
        setOpen(r);
        last.current = pointsOf(rounds) + r.base;
      },
      [meta, level, rounds, at],
    ),
    finish: useCallback(
      (result: GameResult, progress: number) => {
        if (!meta || rounds.length !== at) return;
        const all = [...rounds, roundOf(meta, level, result, progress)];
        setRounds(all);
        setOpen(null);
        last.current = pointsOf(all);
        if (all.length >= total) {
          final.current = { rounds: all, sent: false };
          poke.current();
        } else window.setTimeout(() => setAt(at + 1), 3000);
      },
      [meta, level, rounds, at, total],
    ),
    giveUp: useCallback(async () => {
      if (id) take(await rpc<Duel>('kz_duel_report', { p_duel: id, p_progress: 0, p_score: last.current, p_give_up: true }));
    }, [id, take]),
    cancel: useCallback(async () => {
      if (id) await answerDuel(id, false);
    }, [id]),
  };
}

const begunLive = (startsIn: number | null) => startsIn === 0;
