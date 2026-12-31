import type { AnyGameModule, Difficulty, GameResult } from '@krazy/game-sdk';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { registry } from '../app/games';
import { ServerError } from './api';
import { store } from '../app/store';
import { playPath } from '../session/challenge';
import { generatePuzzle } from '../worker/client';
import { callPush, noteTime, online, rpc, serverNow, useOnline, type Duel } from './account';
import { drawGames } from './draw';
import { boardsIn, drawMinutes, lengthOf, minutesText, roundCap, seriesMinutes } from './length';
import { tableOf } from './table';
import { counted, goodTime, isRight, partOf, pointsOf, prize, roundOf, roundsWon, tied, timeOf, type Outcome, type Part, type Round } from './score';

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
  { id: 'one', icon: '⚡', name: 'משחק יחיד', line: 'סבב אחד', rounds: 1, by: 'points' },
  { id: 'five', icon: '🏆', name: 'סדרה של 5', line: 'מי שצובר יותר', rounds: 5, by: 'points' },
];
/** Matches up to 8.4: by rounds, and the first to solve stopped the round. */
const BEFORE: readonly Format[] = [
  { id: 'one', icon: '⚡', name: 'משחק יחיד', line: '', rounds: 1, by: 'best' },
  { id: 'three', icon: '🥊', name: 'הטוב משלוש', line: '', rounds: 3, by: 'best' },
  { id: 'five', icon: '🏆', name: 'הטוב מחמש', line: '', rounds: 5, by: 'best' },
];
/** Another count of rounds, by points. */
const BY_POINTS: Format = { id: 'points', icon: '💯', name: 'סדרה בנקודות', line: '', rounds: 3, by: 'points' };
export const formatOf = (d: Pick<Duel, 'format' | 'total'>): Format => [...FORMATS, ...BEFORE].find((f) => f.by === (d.format ?? 'points') && f.rounds === d.total) ?? BY_POINTS;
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
/** Drawn, and so in its short cut. */
export const isCut = (d: Kindred, game: string) => pickOf(d) !== 'choose' && lengthOf(game) === 'medium';
/** The easiest boards are also the short ones. */
const CUT_LEVEL = (d: Difficulty): Difficulty => (d === 1 ? 1 : 2);

/* ---------- making and answering ---------- */

export const duelSeed = (id: string) => `duel:${id}`;
export const duelId = (seed: string | null) => (seed?.startsWith('duel:') ? seed.slice(5) : null);
export const duelPath = (d: Pick<Duel, 'id' | 'gameId' | 'games' | 'difficulty'>) => (tableOf(d) ? `/table/${d.id}` : playPath(offered(d)[0]!, duelSeed(d.id), d.difficulty));
export const boardSeed = (id: string, i: number) => (i ? `${duelSeed(id)}~${i}` : duelSeed(id));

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

/** The boards of a match, one for each game. `cuts`: a middling game comes in its short cut. */
export async function dealBoards(games: readonly string[], difficulty: Difficulty, cuts: boolean, not: readonly string[] = []): Promise<{ readonly boards: string[]; readonly goods: number[] }> {
  const boards: string[] = [];
  for (let i = 0, tries = 0; i < games.length; tries++) {
    const game = registry.get(games[i]!), cut = cuts && lengthOf(games[i]!) === 'medium';
    const raw = await generatePuzzle(games[i]!, `free:${games[i]}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, cut ? CUT_LEVEL(difficulty) : difficulty);
    let puzzle: unknown = game.deserializePuzzle(raw);
    if (cut && game.short) {
      const short: unknown = game.short(puzzle);
      if (!short && tries < 40) continue;
      puzzle = short ?? puzzle;
    }
    if (game.endless) puzzle = game.endless(puzzle);
    const board = cut || game.endless ? game.serializePuzzle(puzzle) : raw;
    // The same board twice in one match: dealt again, within reason.
    if ((boards.includes(board) || not.includes(board)) && tries < 20 + 4 * games.length) continue;
    boards.push(board);
    i++;
  }
  return { boards, goods: games.map((g) => Math.round(Math.max(5_000, Math.min(1_200_000, goodTime(registry.get(g).meta, difficulty))))) };
}
/** Games for a match by luck alone: short ones only. */
export const drawFor = (rounds: number) => mix(rounds);

/** What an even series ends with: a single short board. */
const DECIDERS = ['zip', 'hangman', 'sequence', 'glance'] as const;
export async function challenge(friend: string, pick: GamePick, chosen: readonly string[], difficulty: Difficulty, total: number, again: string | null = null): Promise<Duel> {
  const games = pick === 'choose' && chosen.length ? spread(chosen, total) : await mix(pick === 'strike' ? total + SPARE : total);
  const cuts = !(pick === 'choose' && chosen.length), { boards } = await dealBoards(games, difficulty, cuts);
  // A quick game has a few boards in its round, and one short game waits in case it ends even.
  const extra = games.flatMap((g, i) => Array.from({ length: boardsIn(g, difficulty) - 1 }, () => ({ g, i })));
  const { boards: others } = await dealBoards(extra.map((x) => x.g), difficulty, cuts, boards);
  const more = games.map((_, i) => others.filter((_b, n) => extra[n]!.i === i));
  const last = DECIDERS.filter((g) => registry.has(g))[Math.floor(Math.random() * DECIDERS.length)] ?? games[0]!;
  const decider = { game: last, board: (await dealBoards([last], difficulty, true, [...boards, ...others])).boards[0]! };
  // 'mix': a name the app's older versions don't know, so they leave these matches alone.
  const ask = { p_friend: friend, p_game: pick === 'choose' ? 'mix' : LOTTERY, p_difficulty: difficulty, p_puzzle: JSON.stringify({ boards, more, decider }), p_mode: 'live', p_format: 'points', p_games: games, p_total: total };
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

interface Decider {
  readonly game: string;
  readonly board: string;
}
/** Everything there is to play in a match of two by points: every round with its game and its boards' names, the decider last. */
interface Leg {
  readonly game: string;
  readonly seeds: readonly string[];
}
const extrasOf = (puzzle: string): { readonly more: readonly (readonly string[])[]; readonly decider: Decider | null } => {
  const p = JSON.parse(puzzle) as { more?: string[][]; decider?: Decider } | null;
  return { more: Array.isArray(p?.more) ? p.more : [], decider: p?.decider && registry.has(p.decider.game) ? p.decider : null };
};
export function legsOf(d: Kind & Pick<Duel, 'id' | 'puzzle'>): readonly Leg[] {
  const x = d.puzzle ? extrasOf(d.puzzle) : null, games = offered(d);
  const legs = picksOf(d).map((i): Leg => ({ game: games[i]!, seeds: [boardSeed(d.id, i), ...(x?.more[i] ?? []).map((_, n) => `${boardSeed(d.id, i)}~b${n + 1}`)] }));
  return x?.decider ? [...legs, { game: x.decider.game, seeds: [`${duelSeed(d.id)}~z`] }] : legs;
}

/** Puts the match's boards in the store, untouched, so the ordinary play screen opens them. Says what was already played. */
async function layBoards(d: Duel, done: Map<string, Part>): Promise<Round[]> {
  const boards = d.puzzle ? boardsOf(d.puzzle) : [];
  const games = offered(d);
  const rounds: Round[] = [];
  const x = d.puzzle && d.format === 'points' ? extrasOf(d.puzzle) : null;
  const all = [...boards.map((raw, i) => ({ raw, id: games[i]!, seed: boardSeed(d.id, i) })), ...(x?.more ?? []).flatMap((m, i) => m.map((raw, n) => ({ raw, id: games[i]!, seed: `${boardSeed(d.id, i)}~b${n + 1}` }))), ...(x?.decider ? [{ raw: x.decider.board, id: x.decider.game, seed: `${duelSeed(d.id)}~z` }] : [])];
  for (const { raw, id, seed } of all) {
    const game = registry.get(id);
    const saved = await store.loadGame(seed);
    if (!saved) {
      const puzzle = game.deserializePuzzle(raw);
      await store.saveGame({ gameId: game.meta.id, seed, difficulty: d.difficulty, puzzle: raw, state: game.serializeState(game.createState(puzzle)), elapsedMs: 0, solved: false, updatedAt: Date.now() });
    }
  }
  // By points the server has the rounds; from here only the boards already done in the open one.
  if (x) {
    for (const leg of legsOf(d))
      for (const seed of leg.seeds) {
        const game = registry.get(leg.game), saved = await store.loadGame(seed);
        if (!saved?.solved) continue;
        const puzzle = game.deserializePuzzle(saved.puzzle), state = game.deserializeState(saved.state);
        done.set(seed, partOf(game.meta, saved.result ?? game.competition.result(puzzle, state, saved.elapsedMs), game.competition.progress(puzzle, state)));
      }
    return rounds;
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

/** Once one side ends a round without getting it all right, the other has this long. */
const LAST_MS = 60_000;
/** From both being done to the next round: time to see who took it and read what comes. */
const BREAK_MS = 9_000;
/** A solved board is seen for a moment before the next one of its round. */
const NEXT_BOARD_MS = 1_300;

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
  /** Time left for the open round, once the other side has ended it; else null. */
  readonly left: number | null;
  /** By points: the time left on the round's clock, for both alike; null before it runs and after. */
  readonly clock: number | null;
  /** The board of the round on the table, from 0, and how many it has. */
  readonly part: number;
  readonly parts: number;
  /** An even series, and this is the round that decides it. */
  readonly deciding: boolean;
  /** The game of every round, the decider included once it is played. */
  readonly games: readonly string[];
  /** This round is over for me, and the match is not: waiting for the other side, or between rounds. */
  readonly between: boolean;
  /** Milliseconds to the next round, once both are ready for it */
  readonly nextIn: number | null;
  /** Nothing more to play: every round is done, or the match is decided. */
  readonly through: boolean;
  /** The result card, once there is one: closed to look at the board. */
  readonly cardOpen: boolean;
  showCard(open: boolean): void;
  report(result: GameResult, progress: number): void;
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
  /** Boards done so far, by name: a round by points is worked out from its own. */
  const [done, setDone] = useState<ReadonlyMap<string, Part>>(new Map());
  const [part, setPart] = useState(0), endedAt = useRef(0);
  const take = useCallback((d: Duel) => {
    noteTime(d.now);
    setFailed(false);
    setDuel((was) => ({ ...d, puzzle: d.puzzle ?? was?.puzzle }));
    setNow(serverNow());
  }, []);


  useEffect(() => {
    if (!id || !me) return;
    let alive = true;
    void rpc<Duel>('kz_duel', { p_duel: id, p_puzzle: true })
      .then(async (d) => {
        const was = new Map<string, Part>(), laid = await layBoards(d, was);
        if (!alive) return;
        setDone(was);
        const known = d.players[me]?.rounds ?? NONE, count = (d.total ?? 1) + (d.format === 'points' ? 1 : 0);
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
  const byPoints = duel?.format === 'points', set = duel?.total ?? 1;
  const even = byPoints && tied(rounds, theirs, set), total = set + (even ? 1 : 0);
  const startAt = duel?.startAt ? ms(duel.startAt) : null;
  const startsIn = startAt === null ? null : Math.max(0, startAt - now);
  const playing = duel?.status === 'playing' && startsIn === 0;
  const through = rounds.length >= total || duel?.status === 'done';
  const between = !through && rounds.length > at;
  // Both ended this round: the next begins on both screens at one moment, by the server's clock.
  const bothIn = between && theirs.length > at;
  const myRoundAt = duel ? ms(duel.players[me]?.roundAt) : 0, theirRoundAt = duel ? ms(duel.players[duel.rival.id]?.roundAt) : 0;
  const known = duel?.players[me]?.rounds?.length ?? 0;
  const nextAt = bothIn && known > at ? Math.max(myRoundAt, theirRoundAt) + BREAK_MS : null;
  /** When the round on the table began, for an honest clock: it runs also when the app is put away. */
  const roundStart = useRef(0);
  // They finished. All right: the round stops at once. Not all right: a minute, and whatever is on the board counts.
  const legs = useMemo(() => (duel && byPoints ? legsOf(duel) : []), [duel, byPoints]), leg = legs[at] ?? null;
  const ahead = playing && !byPoints && !through && !between ? theirs[at] : undefined;
  // By points nobody stops the other: a round has a clock of its own, the same on both screens.
  const began = at === 0 ? startAt : roundStart.current || null, cap = leg ? roundCap(leg.game, duel!.difficulty) : 0;
  const deadline = byPoints && leg && playing && !through && !between && began ? began + cap : !ahead ? null : isRight(ahead) ? theirRoundAt : theirRoundAt + LAST_MS;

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
  /** The board on the table as it stands, by points. */
  const openPart = useRef<Part | null>(null);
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
    if (left === 0 && deadline !== null && serverNow() >= deadline && byPoints && leg) {
      const ready = leg.seeds.flatMap((s) => done.get(s) ?? []);
      return close(counted([...ready, ...(ready.length < leg.seeds.length && openPart.current ? [openPart.current] : [])], leg.seeds.length, cap, cap, true));
    }
    if (left === 0 && deadline !== null && serverNow() >= deadline) close({ base: openRef.current?.base ?? 0, speed: 0, ms: serverNow() - (roundStart.current || serverNow()), solved: false, cut: true });
  }, [left, deadline, close, byPoints, leg, done, cap]);
  // A round by points: the next board after a moment, and the round itself once all of them are done.
  const ready = leg ? leg.seeds.flatMap((s) => done.get(s) ?? []).length : 0;
  useEffect(() => {
    if (!leg || rounds.length !== at) return;
    if (ready >= leg.seeds.length) {
      if (!playing || !began) return;
      return close(counted(leg.seeds.map((s) => done.get(s)!), leg.seeds.length, Math.min(cap, (endedAt.current || serverNow()) - began), cap));
    }
  }, [leg, ready, playing, began, at, rounds.length, close, cap, done]);
  // On its own: the match is looked at every second, and that must not put the next board off.
  const nextBoard = !!leg && rounds.length === at && ready < leg.seeds.length && ready !== part;
  useEffect(() => {
    if (!nextBoard) return;
    const t = window.setTimeout(() => setPart(ready), ready > part ? NEXT_BOARD_MS : 0);
    return () => window.clearTimeout(t);
  }, [nextBoard, ready, part]);
  const nextIn = nextAt === null ? null : Math.max(0, nextAt - now);
  useEffect(() => {
    if (nextAt === null || nextIn !== 0 || serverNow() < nextAt) return;
    roundStart.current = nextAt;
    setPart(0);
    openPart.current = null;
    setAt(at + 1);
  }, [nextAt, nextIn, at]);

  // What still has to reach the server. A dropped connection only delays it.
  const sent = useRef(0);
  const sentPoints = useRef(-1);
  const points = pointsOf(rounds) + (between || through || rounds.length > at ? 0 : open ? Math.max(0, open.base - (open.less ?? 0)) : 0);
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
  const game = byPoints ? (leg ? registry.get(leg.game) : null) : gameAt(at);
  const level = duel?.difficulty ?? 3;
  return {
    duel,
    failed,
    boardReady,
    startsIn,
    me,
    strike: choosing ? { games: offered(duel!), left: startsIn! - REVEAL_MS, mine: duel!.players[me]?.veto ?? null } : null,
    veto: useCallback((p_game: number) => void (id && rpc<Duel>('kz_duel_veto', { p_duel: id, p_game }).then(take, () => undefined)), [id, take]),
    board: leg ? leg.seeds[Math.min(part, leg.seeds.length - 1)]! : boardSeed(id ?? '', picks[at] ?? 0),
    clock: byPoints ? left : null,
    part,
    parts: leg?.seeds.length ?? 1,
    deciding: even && at === set,
    games: legs.length ? legs.slice(0, Math.max(total, rounds.length)).map((l) => l.game) : duel ? gamesOf(duel) : [],
    emote: useCallback((e: string) => void (id && rpc('kz_duel_emote', { p_duel: id, p_emote: e }).catch(() => undefined)), [id]),
    at,
    total,
    game,
    nextGame: byPoints ? (at + 1 < total && legs[at + 1] ? registry.get(legs[at + 1]!.game) : null) : gameAt(at + 1),
    rounds,
    theirs,
    points,
    progress,
    left: byPoints ? (theirs[at] ? left : null) : left,
    between,
    nextIn,
    through,
    cardOpen,
    showCard: setCardOpen,
    report: useCallback(
      (result, p) => {
        // Only for the board on the table: a finished one is already counted.
        if (!game || rounds.length !== at) return;
        if (leg) {
          const seed = leg.seeds[part];
          if (!seed || done.has(seed)) return;
          const p_ = (openPart.current = partOf(game.meta, { ...result, solved: false }, p));
          const before = leg.seeds.flatMap((s) => done.get(s) ?? []);
          setOpen(counted([...before, p_], leg.seeds.length, 0, 1, true));
          return setProgress((before.length + p) / leg.seeds.length);
        }
        // Speed is earned by finishing: an open board shows what it is worth without it.
        setOpen({ ...roundOf(game.meta, level, { ...result, solved: false }, p), speed: 0 });
        setProgress(p);
      },
      [game, level, rounds.length, at, leg, part, done],
    ),
    finish: useCallback(
      (result: GameResult, p: number) => {
        if (!game || rounds.length !== at) return;
        if (leg) {
          const seed = leg.seeds[part];
          if (!seed || done.has(seed)) return;
          endedAt.current = serverNow();
          openPart.current = null;
          setProgress((leg.seeds.indexOf(seed) + 1) / leg.seeds.length);
          return setDone(new Map(done).set(seed, partOf(game.meta, result, p)));
        }
        const timeMs = roundStart.current ? Math.max(1, serverNow() - roundStart.current) : result.timeMs;
        close(roundOf(game.meta, level, { ...result, timeMs }, p));
      },
      [game, level, rounds.length, at, close, leg, part, done],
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
