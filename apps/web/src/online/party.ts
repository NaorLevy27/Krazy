import type { Difficulty, GameResult } from '@krazy/game-sdk';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { registry } from '../app/games';
import { setRooms } from '../app/modes';
import { DIFFICULTY_LABEL } from '../app/labels';
import { store } from '../app/store';
import { callPush, noteTime, online, rpc, serverNow } from './account';
import { dealBoards, drawFor } from './duel';
import { lengthOf } from './length';
import { startLocal, stepLocal, type LocalParty } from './localParty';
import { firstOf, pointsOf, prize, roundOf, takes, wellNow, type Outcome, type Round } from './score';

/*
 * A game of two to four at one time, on the same boards: quick, ranked, or a room of friends. All
 * three are one thing on the server (kz_party), and this is its other side. Bots sit where nobody
 * does, and are always shown as bots.
 */
export type PartyMode = 'quick' | 'ranked' | 'party';
export interface PartySeat {
  readonly seat: number;
  readonly id: string;
  readonly name: string;
  readonly avatar: unknown;
  /** Played by a bot now; `human`: it is some player's seat. */
  readonly bot: boolean;
  readonly human: boolean;
  readonly team: number;
  /** Agreed to the games that were picked. */
  readonly ok: boolean;
  readonly here: boolean;
  /** Left for good. */
  readonly gone: boolean;
  readonly rounds: readonly Round[];
  readonly progress: number;
  readonly flames: number | null;
  readonly flamesWas: number | null;
  /** Has thrown one of the three out; which one is known of the other side only once both have. */
  readonly banned?: boolean;
  readonly ban?: number | null;
}
export interface Party {
  readonly id: string;
  readonly code: string | null;
  readonly mode: PartyMode;
  readonly status: 'open' | 'playing' | 'done' | 'closed';
  readonly host: number | null;
  readonly me: number | null;
  readonly teams: boolean;
  readonly level: Difficulty;
  readonly total: number;
  readonly pick: readonly string[] | null;
  readonly long: boolean;
  /** Between two friends: begins by itself when both are in, and is over when one leaves. */
  readonly duo?: boolean;
  /** Who was asked, and whether the answer was no. */
  readonly called?: string | null;
  readonly no?: boolean;
  readonly games: readonly string[] | null;
  readonly round: number;
  readonly startAt: string | null;
  readonly endAt: string | null;
  readonly createdAt: string;
  readonly next: string | null;
  readonly now: string;
  readonly seats: readonly PartySeat[];
  readonly boards?: readonly string[] | null;
  /** A match with a draw of three before every round: its games come one by one. */
  readonly bans?: boolean;
  readonly drawAt?: string;
  readonly banUntil?: string;
  readonly draw?: readonly string[] | null;
  /** While it waits: my place among those who look for a match, and how many they are. */
  readonly queue?: readonly [at: number, all: number];
}

/* ---------- the season ---------- */

/** What the highest rating of a month gives when it ends. */
export const SEASON_PRIZES: readonly { readonly at: number; readonly cup: string; readonly coins: number }[] = [
  { at: 60, cup: 'ארד', coins: 500 }, { at: 200, cup: 'כסף', coins: 1_500 }, { at: 400, cup: 'זהב', coins: 3_000 }, { at: 700, cup: 'יהלום', coins: 6_000 },
];
export const seasonPrize = (peak: number) => [...SEASON_PRIZES].reverse().find((p) => peak >= p.at) ?? null;
export const seasonId = (season: string, cup: string) => `season:${season}:${SEASON_PRIZES.findIndex((p) => p.cup === cup) + 1}`;

/* ---------- counting ---------- */

export interface Line {
  readonly key: string;
  readonly seats: readonly PartySeat[];
  /** Rounds taken. */
  readonly wins: number;
  readonly mine: boolean;
  /** From 1; the same for a tie. */
  readonly place: number;
}
/** Which side took each round that everyone has ended: a player, or with teams a team. Same as krazy.party_wins on the server. */
export const sideOf = (p: Party, s: PartySeat) => (p.teams ? s.team : s.seat);
export function takenIn(p: Party, i: number): number | null {
  if (!p.seats.length || !p.seats.every((s) => s.rounds[i])) return null;
  const rounds = p.seats.map((s) => s.rounds[i]!), at = p.bans ? (firstOf(p.games![i]!, rounds)?.i ?? null) : takes(rounds);
  return at === null ? null : sideOf(p, p.seats[at]!);
}
/** The table: a line for each player, or for each team, by the rounds it took. */
export function table(p: Party): readonly Line[] {
  const took = Array.from({ length: p.total }, (_, i) => takenIn(p, i)), groups = p.teams ? [0, 1].map((t) => p.seats.filter((s) => s.team === t)) : p.seats.map((s) => [s]);
  const all = groups.filter((g) => g.length).map((seats) => ({ key: p.teams ? `team${seats[0]!.team}` : seats[0]!.id, seats, wins: took.filter((t) => t === sideOf(p, seats[0]!)).length, mine: seats.some((s) => s.seat === p.me) }));
  return all.map((l) => ({ ...l, place: 1 + all.filter((x) => x.wins > l.wins).length })).sort((a, b) => a.place - b.place || Number(b.mine) - Number(a.mine));
}
/** First is a win, and first together a draw. Whoever stayed when the other left has won. */
export function outcomeIn(p: Party): Outcome {
  const mine = p.seats.find((s) => s.seat === p.me), all = table(p), line = all.find((l) => l.mine);
  if (!mine || !line || mine.gone) return 'lost';
  if ((p.mode === 'ranked' || p.duo) && p.seats.some((s) => s.seat !== p.me && s.gone)) return 'won';
  if (line.place > 1) return 'lost';
  return all.filter((l) => l.place === 1).length > 1 ? 'draw' : 'won';
}
export const starsFor = (p: Party): number => {
  const mine = p.seats.find((s) => s.seat === p.me);
  return !mine || mine.gone ? 0 : prize(pointsOf(mine.rounds), p.level, outcomeIn(p));
};

/* ---------- getting into one ---------- */

const LOCAL = 'kz-party';
const readLocal = (): LocalParty | null => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL) ?? 'null') as LocalParty | null;
  } catch {
    return null;
  }
};
const writeLocal = (l: LocalParty) => {
  try {
    localStorage.setItem(LOCAL, JSON.stringify(l));
  } catch {
    // It then lives as long as the screen does.
  }
};
const memory = new Map<string, LocalParty>();
export const isLocal = (id: string) => id.startsWith('local-');

/** Games I am in the middle of, so what they gave is taken also after leaving the app. */
const OPEN = 'kz-parties';
export const openParties = (): string[] => {
  try {
    return (JSON.parse(localStorage.getItem(OPEN) ?? '[]') as unknown[]).filter((x): x is string => typeof x === 'string').slice(-10);
  } catch {
    return [];
  }
};
export const noteParty = (id: string, on: boolean) => {
  try {
    localStorage.setItem(OPEN, JSON.stringify([...openParties().filter((x) => x !== id), ...(on ? [id] : [])]));
  } catch {
    // Paid only if the screen stays.
  }
};

/** Against a bot, on this phone: for practice, and always called what it is. */
export async function trainParty(level: Difficulty, me: { name: string; avatar: unknown }): Promise<Party> {
  const games = await drawFor(1), { boards, goods } = await dealBoards(games, level), l = startLocal(games, goods, boards, level, me, Date.now());
  memory.set(l.party.id, l);
  writeLocal(l);
  return l.party;
}
/** Three games for the draw of each round, and their boards. */
async function dealDraws(rounds: number, level: Difficulty) {
  // All different, and in each three no two of a kind, as far as it goes.
  const waiting = [...await drawFor(rounds * 3)], games: string[] = [], kind = (id: string) => registry.get(id).meta.category;
  while (waiting.length) {
    const three = games.slice(games.length - (games.length % 3)), at = Math.max(0, games.length % 3 ? waiting.findIndex((g) => !three.some((t) => kind(t) === kind(g))) : 0);
    games.push(...waiting.splice(at, 1));
  }
  return { games, ...(await dealBoards(games, level)) };
}
/** A match with a friend, who is called to it. */
export async function inviteDuo(friend: string, level: Difficulty, total: 1 | 3 | 5, pick: readonly string[] | null): Promise<Party> {
  const p = await rpc<Party>('kz_party_duo', { p_friend: friend, p_level: level, p_total: total, p_pick: pick, p_long: pick?.some((g) => lengthOf(g) === 'long') ?? false });
  void callPush('party', p.id).catch(() => undefined);
  return p;
}
/** A ranked match, with whoever looks for one now: the best of five, and three games in the draw of each round. */
export async function findParty(level: Difficulty): Promise<Party> {
  const { games, goods, boards } = await dealDraws(5, level);
  return rpc<Party>('kz_party_find', { p_mode: 'ranked', p_level: level, p_games: games, p_goods: goods, p_boards: boards });
}
/** The host deals for everyone, and the server starts the clock. */
export async function startParty(p: Party): Promise<Party> {
  const picked = p.pick?.length ? Array.from({ length: p.total }, (_, i) => p.pick![i % p.pick!.length]!) : null;
  const { games, goods, boards } = picked ? { games: picked, ...(await dealBoards(picked, p.level)) } : await dealDraws(p.total, p.level);
  return rpc<Party>('kz_party_start', { p_party: p.id, p_games: games, p_goods: goods, p_boards: boards, p_rules: 2 });
}

/* ---------- being in one ---------- */

export const partySeed = (id: string, round: number) => `duel:p:${id}~${round}`;
async function layBoards(p: Party) {
  for (const [i, raw] of (p.boards ?? []).entries()) {
    const seed = partySeed(p.id, i), game = registry.get(p.games![i]!);
    if (await store.loadGame(seed)) continue;
    const puzzle = game.deserializePuzzle(raw);
    await store.saveGame({ gameId: game.meta.id, seed, difficulty: p.level, puzzle: raw, state: game.serializeState(game.createState(puzzle)), elapsedMs: 0, solved: false, updatedAt: Date.now() });
  }
}

export interface PartyView {
  readonly party: Party | null;
  /** Why it could not be reached, when it never was. */
  readonly failed: string | null;
  /** The net is down now; what is shown is from before. */
  readonly offline: boolean;
  /** The board of the round that is on, or that just ended, is on this phone. */
  readonly ready: boolean;
  /** How many boards are. */
  readonly laid: number;
  /** By the server's clock, in ms. */
  readonly now: number;
  take(p: Party): void;
  set(patch: Readonly<Record<string, unknown>>): Promise<void>;
  report(result: GameResult, progress: number): void;
  finish(result: GameResult, progress: number): void;
  /** Ends my round where it stands. */
  skip(): void;
  /** Says I am ready for the round that comes. */
  next(): void;
  /** Throws out one of the three that were drawn. */
  ban(pick: number): void;
  leave(): Promise<void>;
}
const BEAT = 1_000;
export function useParty(id: string): PartyView {
  const local = isLocal(id);
  const [party, setParty] = useState<Party | null>(null), [failed, setFailed] = useState<string | null>(null), [offline, setOffline] = useState(false), [laid, setLaid] = useState(0), [now, setNow] = useState(serverNow);
  const soon = useRef(0), known = useRef(0), latest = useRef<Party | null>(null), mine = useRef<{ round: number; progress: number; /** What the open board is worth as it stands. */ open: number; well?: Pick<Round, 'acc' | 'score'>; done: Round | null; sent: boolean }>({ round: 0, open: 0, progress: 0, done: null, sent: false });
  const take = useCallback((p: Party) => {
    if (!isLocal(p.id)) noteTime(p.now);
    // An answer that was overtaken on the way changes nothing.
    if (latest.current && Date.parse(p.now) < Date.parse(latest.current.now)) return;
    latest.current = p;
    known.current = Math.max(known.current, p.boards?.length ?? 0);
    setParty((was) => ({ ...p, boards: p.boards ?? was?.boards }));
    setNow(local ? Date.now() : serverNow());
  }, [local]);

  const beat = useCallback(async () => {
    const p = latest.current, m = mine.current;
    if (local) {
      const l = memory.get(id) ?? readLocal();
      if (!l || l.party.id !== id) return setFailed('no_room');
      if (p && p.round !== m.round) mine.current = { round: p.round, open: 0, progress: 0, done: null, sent: false };
      const at = mine.current, next = stepLocal(l, Date.now(), l.party.round === at.round ? { progress: at.progress, ...(at.done ? { round: at.done } : {}) } : undefined);
      memory.set(id, next);
      if (next.party.round !== l.party.round || next.party.status !== l.party.status || !p) writeLocal(next);
      return take(next.party);
    }
    const live = p?.status === 'playing' && Date.parse(p.startAt!) <= serverNow() && m.round === p.round;
    const r = live && !m.sent
      ? await rpc<Party>('kz_party_report', { p_party: id, p_round: m.round, p_progress: m.progress, p_result: m.done ?? (p.bans ? { open: true, ...m.well } : null) })
      : await rpc<Party>('kz_party', { p_party: id, p_boards: !p || (p.status !== 'open' && known.current < (p.games?.length ?? 0)) });
    if (live && m.done && r.seats.find((s) => s.seat === r.me)!.rounds.length > m.round) mine.current = { ...mine.current, sent: true };
    if (r.round !== mine.current.round) mine.current = { round: r.round, open: 0, progress: 0, done: null, sent: false };
    take(r);
  }, [id, local, take]);

  useEffect(() => {
    let alive = true, timer = 0;
    latest.current = null;
    known.current = 0;
    mine.current = { round: 0, open: 0, progress: 0, done: null, sent: false };
    const go = async () => {
      try {
        await beat();
        if (alive) setOffline(false);
      } catch (e) {
        const code = (e as { code?: string }).code ?? '';
        if (alive && (code === 'no_room' || code === 'signed_out')) return setFailed(code);
        if (alive) setOffline(true), latest.current || setFailed(code || 'offline');
      }
      if (alive && latest.current?.status !== 'closed') timer = window.setTimeout(() => void go(), latest.current?.status === 'done' ? 2_500 : local ? 300 : BEAT);
    };
    void go();
    const clock = window.setInterval(() => setNow(local ? Date.now() : serverNow()), 250);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.clearInterval(clock);
    };
  }, [beat, local]);

  // The boards come with the first look at a game that is on.
  const boards = party?.boards, on = party?.status === 'playing';
  useEffect(() => {
    if (!on || !boards || !latest.current) return;
    let alive = true;
    void layBoards({ ...latest.current, boards }).then(() => alive && setLaid(boards.length), () => alive && setFailed('boards'));
    return () => {
      alive = false;
    };
  }, [on, boards]);

  const round = (result: GameResult, progress: number): Round => {
    const p = latest.current!, start = Date.parse(p.startAt!), t = local ? Date.now() : serverNow();
    // The clock that counts is the one everybody shares, also when the app was put away meanwhile.
    return roundOf(registry.get(p.games![p.round]!).meta, p.level, { ...result, timeMs: Math.max(result.timeMs, t - start) }, progress);
  };
  return {
    party, failed, offline, ready: laid > 0 && laid >= Math.min(party?.games?.length ?? 1, (party?.round ?? 0) + 1), laid, now, take,
    set: async (patch) => take(await rpc<Party>('kz_party_set', { p_party: id, p_set: patch })),
    report: useCallback((r: GameResult, progress: number) => {
      const p = latest.current;
      if (!p || mine.current.done || mine.current.round !== p.round) return;
      const moved = mine.current.progress !== progress;
      mine.current = { ...mine.current, progress, well: wellNow(p.games![p.round]!, r), open: roundOf(registry.get(p.games![p.round]!).meta, p.level, { ...r, solved: false }, progress).base };
      // A step forward is seen on the other side at once, not at the next beat.
      if (moved && p.bans && !soon.current) soon.current = window.setTimeout(() => ((soon.current = 0), void beat().catch(() => undefined)), 200);
    }, [beat]),
    finish: useCallback((result: GameResult, progress: number) => {
      const p = latest.current;
      if (!p || p.status !== 'playing' || mine.current.done || mine.current.round !== p.round) return;
      mine.current = { ...mine.current, progress, done: round(result, progress) };
      void beat().catch(() => undefined);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [beat]),
    skip: () => {
      const p = latest.current;
      if (!p || p.status !== 'playing' || mine.current.done || mine.current.round !== p.round) return;
      mine.current = { ...mine.current, done: { base: mine.current.open, speed: 0, ms: Math.max(0, (local ? Date.now() : serverNow()) - Date.parse(p.startAt!)), solved: false, cut: true } };
      void beat().catch(() => undefined);
    },
    ban: (pick) => void (latest.current && rpc<Party>('kz_party_ban', { p_party: id, p_round: latest.current.round, p_pick: pick }).then(take, () => undefined)),
    next: () => void (latest.current && !local && rpc<Party>('kz_party_next', { p_party: id, p_round: latest.current.round }).then(take, () => undefined)),
    leave: async () => {
      noteParty(id, false);
      if (!local) await rpc('kz_party_leave', { p_party: id }).catch(() => undefined);
    },
  };
}

/* ---------- between games ---------- */

export interface PartyNews {
  readonly flames: number;
  /** This month's highest rating, and that of the last month played. */
  readonly season?: { readonly id: string; readonly peak: number; readonly last: string | null; readonly lastPeak: number } | null;
  /** Won, lost, drawn. */
  readonly record: readonly [number, number, number] | null;
  readonly calls: readonly { readonly id: string; readonly code: string; readonly name: string; readonly avatar: unknown; readonly players: number; readonly duo?: boolean; readonly total?: number; readonly level?: Difficulty; readonly pick?: readonly string[] | null; readonly long?: boolean }[];
  readonly open: { readonly id: string; readonly mode: PartyMode } | null;
}
/** What a friend calls to, in a line: the games, how hard, and for a long one how long. */
export const callLine = (c: PartyNews['calls'][number]): string =>
  !c.duo ? (c.players === 1 ? '👥 מחכים רק לך' : `👥 ${c.players} כבר בפנים`) : [(c.total ?? 1) > 1 ? `הטוב מ־${c.total}` : 'משחק אחד', c.pick?.length ? [...new Set(c.pick)].map((g) => registry.get(g).meta.name).join(', ') : 'הגרלה והעפה', DIFFICULTY_LABEL[c.level ?? 2], ...(c.long ? ['⏳ משחק ארוך'] : [])].join(' · ');
const QUIET: PartyNews = { flames: 0, record: null, calls: [], open: null };
let news: PartyNews = QUIET;
const listeners = new Set<() => void>();
export const usePartyNews = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => news);
export async function refreshParties(): Promise<void> {
  let next = QUIET;
  if (online().session) {
    try {
      next = await rpc<PartyNews>('kz_party_news');
      setRooms(true);
    } catch (e) {
      // 404: this server has no rooms yet. Anything else says nothing about it.
      if ((e as { status?: number }).status !== 404) throw e;
      setRooms(false);
    }
  }
  if (JSON.stringify(next) === JSON.stringify(news)) return;
  news = next;
  listeners.forEach((l) => l());
}
export const partyLink = (code: string) => `${window.location.origin}${window.location.pathname}#/party/${code}`;
/** From the phone's own share sheet, or copied. */
export async function shareParty(code: string): Promise<'shared' | 'copied' | 'failed'> {
  const text = `פתחתי חדר ב־Krazy! הקוד: ${code}. נכנסים ומשחקים יחד 👥`, url = partyLink(code);
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Krazy', text, url });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'shared';
    }
  }
  return navigator.clipboard.writeText(`${text}\n${url}`).then(() => 'copied' as const, () => 'failed' as const);
}
export const SAY: Readonly<Record<string, string>> = {
  alone: 'החבר יצא לרגע. מתחילים כששניכם כאן.',
  old_app: 'יש גרסה חדשה. מעדכנים מהכפתור בבית, ואז נכנסים.', no_room: 'אין חדר פתוח עם הקוד הזה. אולי הוא כבר נסגר?', room_full: 'החדר מלא, כבר יש בו ארבעה שחקנים.', room_started: 'שם כבר התחילו לשחק. אפשר להיכנס לסדרה הבאה.', not_agreed: 'יש משחק ארוך ברשימה, וצריך שכולם יסכימו לו.',
};
