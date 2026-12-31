import type { Round } from './score';
import type { Party, PartySeat } from './party';

/*
 * The quick game against a bot with no account and no net: the same party the server runs, kept
 * on this phone. One rule book for both would need one language; this side has only what a single
 * player against a bot needs, and says the same things in the same shape.
 */
export interface LocalParty {
  readonly party: Party;
  readonly goods: readonly number[];
  readonly plan: Round | null;
}
const INTRO = 7_000, BREAK = 9_000, CAP = 900_000, LAST = 240_000;
const NAMES = ['רובי', 'פיקסל', 'בלוקי', 'זיפי', 'ביפ', 'טורבו', 'גלידו', 'ניאון'];
const iso = (t: number) => new Date(t).toISOString();

export function botPlan(good: number, skill: number, random: () => number): Round {
  const ms = Math.round(Math.min(150_000, Math.max(9_000, good * (1.5 - 0.8 * skill) * (0.75 + 0.5 * random())))), ok = random() < 0.72 + 0.22 * skill;
const well = 0.7 + 0.3 * random(), fast = ok ? Math.round(20 * well * Math.max(0, 1 - ms / (2 * good))) : 0;
  return { base: ok ? Math.round(80 * well) + fast : 15 + Math.floor(random() * 35), speed: fast, ms, solved: ok };
}
export function startLocal(games: readonly string[], goods: readonly number[], boards: readonly string[], level: Party['level'], me: { name: string; avatar: unknown }, now: number, random: () => number = Math.random): LocalParty {
  const seat = (n: number, x: Partial<PartySeat>): PartySeat => ({ seat: n, id: '', name: '', avatar: null, bot: false, human: true, team: n % 2, ok: true, here: true, gone: false, rounds: [], progress: 0, flames: null, flamesWas: null, ...x });
  return {
    goods,
    plan: botPlan(goods[0]!, 0.35, random),
    party: {
      id: `local-${now.toString(36)}`, code: null, mode: 'quick', status: 'playing', host: 0, me: 0, teams: false, level, total: games.length, pick: null, long: false, games, boards, round: 0,
      startAt: iso(now + INTRO), endAt: iso(now + INTRO + CAP), createdAt: iso(now), next: null, now: iso(now),
      seats: [seat(0, { id: 'me', name: me.name, avatar: me.avatar }), seat(1, { id: 'bot1', name: NAMES[Math.floor(random() * NAMES.length)]!, bot: true, human: false })],
    },
  };
}
/** Moves it on to this moment; `mine` is what I just did in the round that is on. */
export function stepLocal(l: LocalParty, now: number, mine?: { readonly progress: number; readonly round?: Round }, random: () => number = Math.random): LocalParty {
  const p = l.party, start = Date.parse(p.startAt!), done = (s: PartySeat) => s.rounds.length > p.round;
  if (p.status !== 'playing') return l;
  const at = { ...p, now: iso(now) };
  if (now < start) return { ...l, party: at };
  let [me, bot] = p.seats as [PartySeat, PartySeat], end = Date.parse(p.endAt!), plan = l.plan;
  if (mine && !done(me)) me = { ...me, progress: mine.round ? 1 : mine.progress, rounds: mine.round ? [...me.rounds, mine.round] : me.rounds };
  if (plan && !done(bot)) {
    if (now >= start + plan.ms) (bot = { ...bot, rounds: [...bot.rounds, plan], progress: 1 }), (plan = null);
    else bot = { ...bot, progress: Math.min(0.95, (now - start) / plan.ms) };
  }
  if ([me, bot].some((s) => s.rounds[p.round]?.solved)) end = Math.min(end, now + LAST);
  if (now > end && !done(me)) me = { ...me, rounds: [...me.rounds, { base: Math.min(80, Math.round(80 * me.progress)), speed: 0, ms: end - start, solved: false, cut: true }] };
  if (now > end && !done(bot)) (bot = { ...bot, rounds: [...bot.rounds, plan ?? { base: 0, speed: 0, ms: end - start, solved: false }] }), (plan = null);
  const seats = [me, bot], over = seats.every(done);
  if (!over) return { ...l, plan, party: { ...at, seats, endAt: iso(end) } };
  if (p.round + 1 >= p.total) return { ...l, plan: null, party: { ...at, seats, status: 'done' } };
  return { ...l, plan: botPlan(l.goods[p.round + 1]!, 0.35, random), party: { ...at, seats: seats.map((s) => ({ ...s, progress: 0 })), round: p.round + 1, startAt: iso(now + BREAK), endAt: iso(now + BREAK + CAP) } };
}
