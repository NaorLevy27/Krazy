import type { AnyGameModule, Difficulty, GameResult } from '@krazy/game-sdk';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { registry } from '../app/games';
import { ServerError } from './api';
import { store } from '../app/store';
import { playPath } from '../session/challenge';
import { generatePuzzle } from '../worker/client';
import { callPush, noteTime, online, rpc, serverNow, useOnline, type Duel } from './account';
import { drawGames } from './draw';
import { drawMinutes, lengthOf, minutesText, seriesMinutes } from './length';
import { tableOf } from './table';
import { goodTime, pointsOf, prize, roundOf, roundsWon, timeOf, type Outcome, type Round } from './score';

/* ---------- kinds of match ---------- */

export type FormatId = 'five' | 'three' | 'one';
export interface Format {
  readonly id: FormatId | 'points';
  readonly icon: string;
  readonly name: string;
  readonly line: string;
  readonly rounds: number;
  readonly by: 'best' | 'points';
}
export const FORMATS: readonly Format[] = [
  { id: 'one', icon: '⚡', name: 'משחק יחיד', line: 'סבב אחד', rounds: 1, by: 'best' },
  { id: 'three', icon: '🥊', name: 'הטוב משלוש', line: 'הראשון עם 2', rounds: 3, by: 'best' },
  { id: 'five', icon: '🏆', name: 'הטוב מחמש', line: 'הראשון עם 3', rounds: 5, by: 'best' },
];
/** How matches of version 8.5 went: only in the list of past ones. */
const BY_POINTS: Format = { id: 'points', icon: '🏆', name: 'סדרה', line: '', rounds: 3, by: 'points' };
export const formatOf = (d: Pick<Duel, 'format' | 'total'>): Format => FORMATS.find((f) => f.by === (d.format ?? 'points') && f.rounds === d.total) ?? BY_POINTS;
/** Rounds that take a best-of match. */
export const roundsToWin = (total: number) => Math.floor(total / 2) + 1;

/** Games a draw has too many of: each side may strike one out. */
const SPARE = 2;
/** The last part of the wait: the draw is settled and shown, and both get ready. Matches the server. */
const REVEAL_MS = 8_000;
type Kind = Pick<Duel, 'games' | 'gameId' | 'draw' | 'total' | 'players'>;

/** Every game on offer: those of the rounds, and in a draw also the two that will fall. */
const offered = (d: Pick<Duel, 'games' | 'gameId'>): readonly string[] => (d.games?.length ? d.games : [d.gameId]);
/** The places, in that list, of the rounds' games: what is left after both strikes, in the drawn order. */
export function picksOf(d: Kind): readonly number[] {
  const all = offered(d).map((_, i) => i);
  if (!d.draw) return all;
  const out = new Set(Object.values(d.players).map((p) => p.veto ?? -1));
  return all.filter((i) => !out.has(i)).slice(0, d.total ?? 1);
}
/** The game of every round. */
export const gamesOf = (d: Kind): readonly string[] => picksOf(d).map((i) => offered(d)[i]!);
export const canPlay = (d: Pick<Duel, 'games' | 'gameId'>) => Boolean(tableOf(d)) || offered(d).every((g) => registry.has(g));
/** "זיפ", or "זיפ, וורדל ועוד 3" for a mix. */
export function gamesLine(d: Kind & Pick<Duel, 'status'>): string {
  const table = tableOf(d);
  if (table) return table.name;
  if (pickOf(d) !== 'choose' && d.status !== 'done') return d.draw ? 'מבטלים ומגרילים' : 'משחקים בהגרלה';
  const names = [...new Set(gamesOf(d))].map((g) => registry.get(g).meta.name);
  return names.length <= 2 ? names.join(' ו') : `${names.slice(0, 2).join(', ')} ועוד ${names.length - 2}`;
}

/** "⏳ ארוך, כ־9 דק׳", for whoever is invited. */
export function matchTime(d: Duel): string {
  const games = gamesOf(d), long = pickOf(d) === 'choose' && games.some((g) => lengthOf(g) === 'long');
  return `${long ? '⏳ משחק ארוך, ' : ''}${minutesText(pickOf(d) === 'choose' ? seriesMinutes(games, d.difficulty) : drawMinutes(d.total ?? 1, d.difficulty))}`;
}

/** When each game was last met in a battle: played, or struck out of a draw. */
async function lastMet(): Promise<Map<string, number>> {
  const met: Map<string, number> = await store.playedInDuels().catch(() => new Map<string, number>());
  const at = (game: string, when: number) => met.set(game, Math.max(met.get(game) ?? 0, when));
  for (const d of online().social?.duels ?? [])
    for (const p of Object.values(d.players)) {
      const out = p.veto === undefined || p.veto === null ? undefined : d.games?.[p.veto];
      if (d.draw && out) at(out, Date.parse(d.createdAt));
    }
  return met;
}
/** Games by luck: each once, those not met lately first. */
const mix = async (n: number) => drawGames(registry.list().filter((g) => SHARED(g.meta.id)).map((g) => ({ id: g.meta.id, category: g.meta.category })), n, await lastMet());
/** How the games of a match are set: by luck alone, by luck after each strikes one out, or by hand. */
export type GamePick = 'draw' | 'strike' | 'choose';
/** What a match by luck alone is filed under, so that both sides, and another match, know it. */
const LOTTERY = 'lottery';
export const pickOf = (d: Kindred): GamePick => (d.draw ? 'strike' : d.gameId === LOTTERY ? 'draw' : 'choose');
type Kindred = Readonly<{ draw?: boolean; gameId: string }>;

/** The chosen games over the rounds, starting again from the first when there are fewer. */
export const spread = (chosen: readonly string[], n: number): string[] => Array.from({ length: n }, (_, i) => chosen[i % chosen.length]!);

/** Every game can be played with a friend; the long ones only by choice (see length.ts). */
export const SHARED = (id: string) => registry.has(id);
/* ---------- making and answering ---------- */

export const duelSeed = (id: string) => `duel:${id}`;
export const duelId = (seed: string | null) => (seed?.startsWith('duel:') ? seed.slice(5) : null);
export const duelPath = (d: Pick<Duel, 'id' | 'gameId' | 'games' | 'difficulty'>) => (tableOf(d) ? `/table/${d.id}` : playPath(offered(d)[0]!, duelSeed(d.id), d.difficulty));
export const boardSeed = (id: string, i: number) => (i ? `${duelSeed(id)}~${i}` : duelSeed(id));

/**
 * Invites a friend to play now, on boards made here that both get. The friend's phone rings.
 * With strikes, two games more than needed are drawn.
 */
/** How long an invitation rings, and how long an accepted one waits for whoever invited. */
export const RING_MS = 180_000;

/**
 * Rings the other one's phone: 'invite' to a match, or 'ready', I am in the room you opened. While
 * they have Krazy open the server says no, since it shows in the game itself. Asked again while it
 * waits, so the phone does ring if they put the app away without answering. It rings once at most.
 */
/** Invitations that no phone took, for the room to say so. */
const silent = new Set<string>(), told = new Set<() => void>();
export const useSilent = (id: string) => useSyncExternalStore((f) => (told.add(f), () => told.delete(f)), () => silent.has(id));
const hush = (id: string, on: boolean) => {
  if (silent.has(id) === on) return;
  if (on) silent.add(id);
  else silent.delete(id);
  told.forEach((f) => f());
};
export function ringPhone(kind: 'invite' | 'ready', id: string, until = Date.now() + RING_MS): void {
  const d = online().social?.duels.find((x) => x.id === id);
  if (Date.now() >= until || (d && (d.status !== 'invited' || (kind === 'invite' && d.acceptedAt)))) return;
  void callPush<{ sent: number }>(kind, id)
    .catch(() => ({ sent: 0 }))
    .then(({ sent }) => {
      if (kind === 'invite') hush(id, !sent);
      if (!sent) window.setTimeout(() => ringPhone(kind, id, until), 10_000);
    });
}

/** The boards of a match, one whole game for each round. */
export async function dealBoards(games: readonly string[], difficulty: Difficulty): Promise<{ readonly boards: string[]; readonly goods: number[] }> {
  const boards: string[] = [];
  for (let i = 0, tries = 0; i < games.length; tries++) {
    const game = registry.get(games[i]!), raw = await generatePuzzle(games[i]!, `free:${games[i]}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, difficulty);
    // Without lives, so that nobody is put out before the end.
    const board = game.endless ? game.serializePuzzle(game.endless(game.deserializePuzzle(raw))) : raw;
    // The same board twice in one match: dealt again, within reason.
    if (boards.includes(board) && tries < 20) continue;
    boards.push(board);
    i++;
  }
  return { boards, goods: games.map((g) => Math.round(Math.max(5_000, Math.min(1_200_000, goodTime(registry.get(g).meta, difficulty))))) };
}
/** Games for a match by luck alone: never a long one. */
export const drawFor = (rounds: number) => mix(rounds);

export async function challenge(friend: string, pick: GamePick, chosen: readonly string[], difficulty: Difficulty, total: number, again: string | null = null): Promise<Duel> {
  const games = pick === 'choose' && chosen.length ? spread(chosen, total) : await mix(pick === 'strike' ? total + SPARE : total);
  const { boards } = await dealBoards(games, difficulty);
  // 'mix': a name the app's older versions don't know, so they leave these matches alone.
  const ask = { p_friend: friend, p_game: pick === 'choose' ? 'mix' : LOTTERY, p_difficulty: difficulty, p_puzzle: JSON.stringify({ boards }), p_mode: 'live', p_format: 'best', p_games: games, p_total: total };
  const d = await rpc<Duel>('kz_duel_new', again ? { ...ask, p_again: again } : ask).catch((e: unknown) => {
    // A server that does not know rooms yet: an ordinary invitation, with a ring.
    if (again && e instanceof ServerError && e.status === 404) return rpc<Duel>('kz_duel_new', ask);
    throw e;
  });
  ringPhone('invite', d.id);
  return d;
}

export const EMOTES = ['😂', '😎', '🔥', '😱', '👏', '❤️', '😜', '🙈'] as const;

export async function answerDuel(id: string, accept: boolean): Promise<void> {
  await rpc<void>('kz_duel_answer', { p_duel: id, p_accept: accept });
  // Calls the one who invited back, if they have left the room.
  if (accept) ringPhone('ready', id);
}

/** Out of the room: a match offered in it is answered with a no. */
export const leaveRoom = (id: string) => rpc<void>('kz_duel_leave', { p_duel: id });

/** Played to the end, one way or the other. Matches from before points have no rounds, and paid their boards one by one. */
export const isPlayed = (d: Duel) => d.status === 'done' && canPlay(d) && (Boolean(tableOf(d)) || Object.values(d.players).some((p) => p.rounds));
/** The kind of game a table counts as, for the heat of each category. */
const LIKE = { pairs: 'pairs', places: 'connections', hangman: 'hangman' } as const;
export const heatGames = (d: Duel): readonly string[] => {
  const table = tableOf(d);
  return table ? [LIKE[table.kind]] : gamesOf(d);
};

/** How a finished match came out for a player, and the stars it pays each side. */
export function outcomeOf(d: Duel, me: string): { mine: Outcome; stars: number; rivalStars: number; won: readonly [number, number] } {
  const a = d.players[me], b = d.players[d.rival.id];
  const mine: Outcome = d.winner === me ? 'won' : d.winner ? 'lost' : 'draw';
  const theirs: Outcome = mine === 'won' ? 'lost' : mine === 'lost' ? 'won' : 'draw';
  const quit = a?.gaveUp ? 'me' : b?.gaveUp ? 'rival' : null;
  return {
    mine,
    stars: prize(a?.score ?? 0, d.difficulty, mine, quit),
    rivalStars: prize(b?.score ?? 0, d.difficulty, theirs, quit === 'me' ? 'rival' : quit === 'rival' ? 'me' : null),
    won: roundsWon(a?.rounds ?? [], b?.rounds ?? []),
  };
}
/** The result in numbers, mine first: rounds in a best-of, points otherwise. */
export function resultPair(d: Duel, me: string): readonly [number, number] {
  return d.format === 'best' ? outcomeOf(d, me).won : [d.players[me]?.score ?? 0, d.players[d.rival.id]?.score ?? 0];
}

/* ---------- playing ---------- */

const boardsOf = (puzzle: string): readonly string[] => {
  const p = JSON.parse(puzzle) as { boards?: unknown };
  return p && Array.isArray(p.boards) ? (p.boards as string[]) : [puzzle];
};

/** Puts the match's boards in the store, untouched, so the ordinary play screen opens them. Says what was already played. */
async function layBoards(d: Duel): Promise<Round[]> {
  const boards = d.puzzle ? boardsOf(d.puzzle) : [];
  const games = offered(d);
  const rounds: Round[] = [];
  for (const [i, raw] of boards.entries()) {
    const game = registry.get(games[i]!);
    const seed = boardSeed(d.id, i);
    const saved = await store.loadGame(seed);
    if (!saved) {
      const puzzle = game.deserializePuzzle(raw);
      await store.saveGame({ gameId: game.meta.id, seed, difficulty: d.difficulty, puzzle: raw, state: game.serializeState(game.createState(puzzle)), elapsedMs: 0, solved: false, updatedAt: Date.now() });
    }
  }
  for (const [n, i] of picksOf(d).entries()) {
    const game = registry.get(games[i]!), saved = await store.loadGame(boardSeed(d.id, i));
    if (saved?.solved && rounds.length === n) {
      const puzzle = game.deserializePuzzle(saved.puzzle), state = game.deserializeState(saved.state);
      rounds.push(roundOf(game.meta, d.difficulty, saved.result ?? game.competition.result(puzzle, state, saved.elapsedMs), game.competition.progress(puzzle, state)));
    }
  }
  return rounds;
}

/** Once one side has ended a round the other goes on to its own end. This long at the very most, for a phone that was put away. */
const lastMs = (game: string, d: Difficulty) => Math.max(180_000, 2 * goodTime(registry.get(game).meta, d));
/** The time left is shown only when it is nearly over. */
export const SHOWN_MS = 30_000;
/** Both are done, and nobody asked for the next round: it comes by itself. */
const BY_ITSELF_MS = 15_000;
/** When a round began here, also after the app was closed in the middle of it. */
const beganAt = (id: string, at: number): number => {
  const key = `kz-round:${id}:${at}`;
  try {
    const had = Number(sessionStorage.getItem(key));
    if (had > 0) return had;
    const now = serverNow();
    sessionStorage.setItem(key, String(now));
    return now;
  } catch {
    return serverNow();
  }
};

export interface DuelView {
  readonly duel: Duel | null;
  readonly failed: boolean;
  readonly boardReady: boolean;
  /** Milliseconds to the start; 0 once the race is on, null while waiting for the other side. */
  readonly startsIn: number | null;
  readonly me: string;
  /** Games to strike out from, while there is time: their places in the list, and the time left. */
  readonly strike: { readonly games: readonly string[]; readonly left: number; readonly mine: number | null } | null;
  veto(place: number): void;
  /** The store's name for the open board. */
  readonly board: string;
  emote(e: string): void;
  /** The round on the table, from 0, out of how many, and its game. */
  readonly at: number;
  readonly total: number;
  readonly game: AnyGameModule | null;
  /** The next round's game, when there is one. */
  readonly nextGame: AnyGameModule | null;
  /** My finished rounds, and all my points with what the open board is worth so far. */
  readonly rounds: readonly Round[];
  readonly theirs: readonly Round[];
  readonly points: number;
  /** How far the open board is, 0 to 1. */
  readonly progress: number;
  /** The other side has ended the round that is open here. */
  readonly behind: boolean;
  /** Time left for the open round, once there is little of it; else null. */
  readonly left: number | null;
  /** Leaves the open round as it is. */
  skip(): void;
  /** This round is over for me, and the match is not: waiting for the other side, or between rounds. */
  readonly between: boolean;
  /** Both are done, and the next round begins at a tap, on each side by itself. */
  readonly ready: boolean;
  next(): void;
  /** Nothing more to play: every round is done, or the match is decided. */
  readonly through: boolean;
  /** The result card, once there is one: closed to look at the board. */
  readonly cardOpen: boolean;
  showCard(open: boolean): void;
  report(result: Pick<GameResult, 'score' | 'timeMs'>, progress: number): void;
  finish(result: GameResult, progress: number): void;
  giveUp(): Promise<void>;
  cancel(): Promise<void>;
  /** Looks at the server now, not at the next beat. */
  refresh(): void;
}

const NONE: readonly Round[] = [];
const ms = (iso?: string | null) => (iso ? new Date(iso).getTime() : 0);

/** Follows one match: the other side about once a second, and mine sent as it changes. */
export function useDuel(id: string | null): DuelView {
  const { session } = useOnline();
  const me = session?.id ?? '';
  const [duel, setDuel] = useState<Duel | null>(null);
  const [failed, setFailed] = useState(false);
  const [boardReady, setBoardReady] = useState(false);
  const [rounds, setRounds] = useState<readonly Round[]>(NONE);
  /** What the open board would be worth if it stopped here. */
  const [open, setOpen] = useState<Round | null>(null);
  const [progress, setProgress] = useState(0);
  const [at, setAt] = useState(0);
  const [cardOpen, setCardOpen] = useState(true);
  const [now, setNow] = useState(serverNow);
  const take = useCallback((d: Duel) => {
    noteTime(d.now);
    setFailed(false);
    setDuel((was) => ({ ...d, puzzle: d.puzzle ?? was?.puzzle }));
    setNow(serverNow());
  }, []);

  const total = duel?.total ?? 1;

  useEffect(() => {
    if (!id || !me) return;
    let alive = true;
    void rpc<Duel>('kz_duel', { p_duel: id, p_puzzle: true })
      .then(async (d) => {
        const laid = await layBoards(d);
        if (!alive) return;
        const known = d.players[me]?.rounds ?? NONE, count = d.total ?? 1;
        // A round closed by the clock is only on the server; one that never reached it is only here.
        const mine = known.length >= laid.length ? known : [...known, ...laid.slice(known.length)];
        setRounds(mine);
        sent.current = known.length;
        // Back to the round just ended, and on from there with the other side.
        setAt(Math.max(0, Math.min(mine.length - 1, count - 1)));
        take(d);
        setBoardReady(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id, me, take]);

  const theirs = (duel && duel.players[duel.rival.id]?.rounds) || NONE;
  const startAt = duel?.startAt ? ms(duel.startAt) : null;
  const startsIn = startAt === null ? null : Math.max(0, startAt - now);
  const playing = duel?.status === 'playing' && startsIn === 0;
  const through = rounds.length >= total || duel?.status === 'done';
  const between = !through && rounds.length > at;
  // Both ended this round. The next one begins for each at a tap, and is timed from there.
  const bothIn = between && theirs.length > at;
  const myRoundAt = duel ? ms(duel.players[me]?.roundAt) : 0, theirRoundAt = duel ? ms(duel.players[duel.rival.id]?.roundAt) : 0;
  const known = duel?.players[me]?.rounds?.length ?? 0;
  const nextAt = bothIn && known > at ? Math.max(myRoundAt, theirRoundAt) + BY_ITSELF_MS : null;
  /** When the round on the table began, for an honest clock: it runs also when the app is put away. */
  const roundStart = useRef(0);
  const ahead = playing && !through && !between ? theirs[at] : undefined;
  const deadline = ahead && duel ? theirRoundAt + lastMs(gamesOf(duel)[at] ?? duel.gameId, duel.difficulty) : null;

  useEffect(() => {
    // The start moves along while the other side isn't here yet.
    if (!playing && at === 0 && startsIn) roundStart.current = 0;
    if (playing && at === 0 && !roundStart.current) roundStart.current = startAt ?? serverNow();
  }, [playing, at, startAt, startsIn]);

  const close = useCallback(
    (r: Round) => {
      setRounds((was) => (was.length === at ? [...was, r] : was));
      setOpen(null);
      setProgress(0);
      window.setTimeout(() => poke.current(), 0);
    },
    [at],
  );
  const openRef = useRef(open);
  openRef.current = open;

  // One clock for all that is timed: the start, the last minute, the next round.
  const ticking = (startAt !== null && startsIn !== 0) || deadline !== null || nextAt !== null;
  useEffect(() => {
    if (!ticking) return;
    const t = window.setInterval(() => setNow(serverNow()), 200);
    return () => window.clearInterval(t);
  }, [ticking]);
  const left = deadline === null ? null : Math.max(0, deadline - now);
  useEffect(() => {
    if (left === 0 && deadline !== null && serverNow() >= deadline) close({ base: openRef.current?.base ?? 0, speed: 0, ms: serverNow() - (roundStart.current || serverNow()), solved: false, cut: true });
  }, [left, deadline, close]);
  const ready = nextAt !== null, itself = ready && now >= nextAt;
  const go = useCallback(() => {
    if (!id || !ready) return;
    roundStart.current = beganAt(id, at + 1);
    setAt(at + 1);
  }, [id, ready, at]);
  useEffect(() => {
    if (itself) go();
  }, [itself, go]);

  // What still has to reach the server. A dropped connection only delays it.
  const sent = useRef(0);
  const sentPoints = useRef(-1);
  const points = pointsOf(rounds) + (between || through ? 0 : (open?.base ?? 0));
  const state = useRef({ rounds, points, progress, playing });
  state.current = { rounds, points, progress, playing };
  const poke = useRef<() => void>(() => undefined);
  const over = duel?.status === 'declined' || duel?.status === 'cancelled';
  /** Over, and only reactions still come in. */
  const slow = duel?.status === 'done';

  useEffect(() => {
    if (!id || !boardReady || over) return;
    let alive = true, busy = false;
    const beat = async () => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const s = state.current, key = s.points * 1000 + Math.round(s.progress * 100);
        let d: Duel;
        if (s.rounds.length > sent.current) {
          const n = s.rounds.length;
          d = await rpc<Duel>('kz_duel_report', {
            p_duel: id, p_progress: 0, p_finished: n >= total, p_solved: s.rounds.every((r) => r.solved), p_score: pointsOf(s.rounds), p_time_ms: timeOf(s.rounds), p_rounds: s.rounds,
          });
          sent.current = n;
        } else if (s.playing && s.rounds.length < total && key !== sentPoints.current) {
          d = await rpc<Duel>('kz_duel_report', { p_duel: id, p_progress: Math.min(1, s.progress), p_score: s.points });
          sentPoints.current = key;
        } else d = await rpc<Duel>('kz_duel', { p_duel: id });
        if (alive) take(d);
      } catch {
        // Tries again with the next beat.
      } finally {
        busy = false;
      }
      // A round that ended while the last call was out goes right after it.
      if (alive && state.current.rounds.length > sent.current && navigator.onLine) window.setTimeout(() => void beat(), 300);
    };
    void beat();
    poke.current = () => void beat();
    const timer = window.setInterval(() => void beat(), slow ? 2000 : 1100);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [id, boardReady, over, slow, total, take]);

  const picks = useMemo(() => (duel ? picksOf(duel) : []), [duel]);
  const gameAt = (i: number) => (duel && picks[i] !== undefined ? registry.get(offered(duel)[picks[i]]!) : null);
  const choosing = !!duel?.draw && duel.status === 'playing' && startsIn !== null && startsIn > REVEAL_MS;
  const game = gameAt(at);
  const level = duel?.difficulty ?? 3;
  return {
    duel,
    failed,
    boardReady,
    startsIn,
    me,
    strike: choosing ? { games: offered(duel!), left: startsIn! - REVEAL_MS, mine: duel!.players[me]?.veto ?? null } : null,
    veto: useCallback((p_game: number) => void (id && rpc<Duel>('kz_duel_veto', { p_duel: id, p_game }).then(take, () => undefined)), [id, take]),
    board: boardSeed(id ?? '', picks[at] ?? 0),
    emote: useCallback((e: string) => void (id && rpc('kz_duel_emote', { p_duel: id, p_emote: e }).catch(() => undefined)), [id]),
    at,
    total,
    game,
    nextGame: gameAt(at + 1),
    rounds,
    theirs,
    points,
    progress,
    behind: !!ahead,
    left: left !== null && left < SHOWN_MS ? left : null,
    skip: useCallback(() => close({ base: openRef.current?.base ?? 0, speed: 0, ms: serverNow() - (roundStart.current || serverNow()), solved: false, cut: true }), [close]),
    between,
    ready,
    next: go,
    through,
    cardOpen,
    showCard: setCardOpen,
    report: useCallback(
      (result, p) => {
        // Only for the board on the table: a finished one is already counted.
        if (!game || rounds.length !== at) return;
        setOpen({ ...roundOf(game.meta, level, { ...result, solved: false }, p), speed: 0 });
        setProgress(p);
      },
      [game, level, rounds.length, at],
    ),
    finish: useCallback(
      (result: GameResult, p: number) => {
        if (!game || rounds.length !== at) return;
        const timeMs = roundStart.current ? Math.max(1, serverNow() - roundStart.current) : result.timeMs;
        close(roundOf(game.meta, level, { ...result, timeMs }, p));
      },
      [game, level, rounds.length, at, close],
    ),
    giveUp: useCallback(async () => {
      if (id) take(await rpc<Duel>('kz_duel_report', { p_duel: id, p_progress: 0, p_score: state.current.points, p_give_up: true }));
    }, [id, take]),
    refresh: useCallback(() => poke.current(), []),
    cancel: useCallback(async () => {
      if (id) await answerDuel(id, false);
    }, [id]),
  };
}
