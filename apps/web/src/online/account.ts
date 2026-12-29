import { dayRow, weekOf } from '@krazy/economy';
import { changes, forgetSync, resetAll, syncRev, take, type CloudItem } from '@krazy/storage';
import { useSyncExternalStore } from 'react';
import type { Round } from './score';
import { store } from '../app/store';
import { callEdge, callServer, endSession, renew, ServerError, setPassword, signIn, signUp, recover, type Session } from './api';

/*
 * The signed-in player, and what the server last said about friends and duels. Optional: with
 * no account Krazy plays exactly as before, all on the device.
 */

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly stars: number;
  readonly solved: number;
  readonly streak: number;
  readonly weekKey: string;
  readonly weekStars: number;
  /** Not there from a server that doesn't know heat yet. */
  readonly heat?: number;
  readonly weekHeat?: number;
  readonly avatar: unknown;
  readonly online: boolean;
}
export interface Friend extends Person {
  readonly wins: number;
  readonly losses: number;
}
export interface DuelPlayer {
  readonly progress: number;
  readonly finishedAt: string | null;
  readonly solved: boolean | null;
  readonly score: number | null;
  readonly timeMs: number | null;
  readonly gaveUp: boolean;
  readonly rounds?: readonly Round[] | null;
  /** When the last of them ended, by the server's clock. */
  readonly roundAt?: string | null;
  readonly emote?: string | null;
  readonly emoteAt?: string | null;
  /** In a draw: the game struck out, by its place in the list; -1 for none; null while thinking. */
  readonly veto?: number | null;
  /** In the room right now. */
  readonly here?: boolean;
}
export interface Rematch {
  readonly id: string;
  readonly status: Duel['status'];
  /** I offered it. */
  readonly mine: boolean;
  readonly accepted: boolean;
  readonly gameId: string;
  readonly games?: readonly string[] | null;
  readonly difficulty: Duel['difficulty'];
}
export interface Duel {
  readonly id: string;
  readonly gameId: string;
  readonly difficulty: 1 | 2 | 3 | 4 | 5;
  readonly status: 'invited' | 'playing' | 'done' | 'declined' | 'cancelled';
  readonly winner: string | null;
  /** 'best': most rounds won. 'points': most points. */
  readonly format?: 'best' | 'points';
  readonly total?: number;
  /** The games of the rounds, in order. In a draw there are two too many. */
  readonly games?: readonly string[] | null;
  readonly draw?: boolean;
  /** The match this one was offered after, in its room; and the last one offered after this. */
  readonly againOf?: string | null;
  readonly again?: Rematch | null;
  /** I sent the invitation. */
  readonly mine: boolean;
  readonly createdAt: string;
  /** The guest said yes. The start waits for both to be in the room. */
  readonly acceptedAt?: string | null;
  readonly startAt: string | null;
  readonly endedAt?: string | null;
  readonly rival: { readonly id: string; readonly name: string; readonly avatar?: unknown };
  readonly players: Readonly<Record<string, DuelPlayer>>;
  readonly puzzle?: string;
  readonly now?: string;
}
export interface Social {
  readonly now: string;
  readonly me: Person;
  readonly friends: readonly Friend[];
  readonly asking: readonly { readonly id: string; readonly name: string; readonly mine: boolean }[];
  readonly duels: readonly Duel[];
  readonly duelWins: number;
}

export interface Online {
  readonly session: Session | null;
  readonly social: Social | null;
  /** The last sync: idle, working, or why it failed. */
  readonly sync: 'idle' | 'busy' | 'offline' | 'error';
  readonly syncedAt: number;
}

const ACCOUNT = 'krazy.account';
/** Left by signing out. Starts like the session's key, so it is never synced or backed up. */
const OUT = 'krazy.account.out';
/** Whose progress is on this device, kept after signing out, so two players never get mixed. */
const OWNER = 'krazy.owner';

function readSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(ACCOUNT) ?? 'null') as Session | null;
    return s && typeof s.refresh === 'string' && typeof s.id === 'string' ? s : null;
  } catch {
    return null;
  }
}

let state: Online = { session: readSession(), social: null, sync: 'idle', syncedAt: 0 };
const listeners = new Set<() => void>();
const set = (patch: Partial<Online>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const keep = (s: Session | null) => {
  if (s) {
    localStorage.setItem(ACCOUNT, JSON.stringify(s));
    localStorage.removeItem(OUT);
  }
  else localStorage.removeItem(ACCOUNT);
  set({ session: s, ...(s ? {} : { social: null }) });
};

export const online = () => state;
export function useOnline(): Online {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

let renewing: Promise<Session> | null = null;
async function token(force = false): Promise<string> {
  // Another tab may have renewed it already: its refresh token is the one that still works.
  const s = readSession();
  if (!s) throw new ServerError('signed_out', 401);
  if (!force && s.until - Date.now() > 60_000) return s.access;
  renewing ??= renew(s)
    .then((n) => (keep(n), n))
    .catch((e: unknown) => {
      if (e instanceof ServerError && (e.status === 400 || e.status === 401 || e.status === 403)) keep(null);
      throw e;
    })
    .finally(() => (renewing = null));
  return (await renewing).access;
}

/** Calls the server as the signed-in player. */
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  try {
    return await callServer<T>(fn, args, await token());
  } catch (e) {
    if (e instanceof ServerError && e.status === 401) return callServer<T>(fn, args, await token(true));
    throw e;
  }
}

/** The function that writes to phones. */
export const callPush = async <T = unknown,>(kind: string, id?: string): Promise<T> => callEdge<T>('push', { kind, id }, await token());

/* ---------- signing in and out ---------- */

/** Someone else's progress is on this device: signing in would mix the two. */
export const otherOwner = (s: Session) => {
  const owner = localStorage.getItem(OWNER);
  return owner !== null && owner !== s.id;
};

let pending: Session | null = null;
/** Signs in or up. 'conflict' when this device holds another player's progress: ask, then `takeOver`. */
export async function enter(mode: 'in' | 'up', name: string, password: string, code?: string): Promise<'ok' | 'conflict'> {
  const s = await (code ? recover(name.trim(), code, password) : (mode === 'up' ? signUp : signIn)(name.trim(), password));
  if (otherOwner(s)) {
    pending = s;
    return 'conflict';
  }
  await settle(s);
  return 'ok';
}

/** Clears the other player's progress off this device and goes on with the new one's. */
export async function takeOver(): Promise<void> {
  const s = pending;
  if (!s) return;
  pending = null;
  // The name and settings were the other player's too.
  await resetAll();
  await settle(s);
}

async function settle(s: Session) {
  if (localStorage.getItem(OWNER) !== s.id) forgetSync();
  localStorage.setItem(OWNER, s.id);
  keep(s);
  await syncNow();
  await refreshSocial().catch(() => undefined);
}

/**
 * Signs out, and the app opens on the way in until someone signs in. Returns false, still signed
 * in, when the last progress could not be saved first; `anyway` signs out regardless. What is on
 * the device stays for the same player; another one replaces it (see `enter`).
 */
/** Set by the app: what to undo on the server before signing out (this phone's notifications). */
export const beforeLeave: { current: (() => Promise<void>) | null } = { current: null };

export async function leave(anyway = false): Promise<boolean> {
  if (!anyway) {
    await syncNow();
    if (state.sync !== 'idle' && readSession()) return false;
  }
  await beforeLeave.current?.().catch(() => undefined);
  const s = readSession();
  if (s) await endSession(s.access).catch(() => undefined);
  localStorage.setItem(OUT, '1');
  keep(null);
  return true;
}

/** Signed out on purpose: the way in is shown first. */
export const signedOut = () => {
  try {
    return localStorage.getItem(OUT) !== null && !readSession();
  } catch {
    return false;
  }
};

/** Checks the current password by signing in with it, then sets the new one. */
export async function changePassword(current: string, next: string): Promise<void> {
  const was = readSession();
  if (!was) throw new ServerError('signed_out', 401);
  const s = await signIn(was.name, current);
  await setPassword(next, current, s.access);
  keep(s);
}

/** A new recovery code. The server gives one only right after the password was typed, so it is asked for unless that was now. */
export async function makeCode(password?: string): Promise<string> {
  const was = readSession();
  if (!was) throw new ServerError('signed_out', 401);
  if (password !== undefined) keep(await signIn(was.name, password));
  return rpc<string>('kz_recovery_make');
}
export const hasCode = () => rpc<boolean>('kz_recovery_has');

export async function deleteAccount(): Promise<void> {
  await rpc('kz_delete_me');
  localStorage.removeItem(OWNER);
  forgetSync();
  keep(null);
}

/**
 * Everything from the beginning: the account with its cloud save, and all there is on this device.
 * The server goes first, so with no connection nothing is half erased.
 */
export async function startFresh(): Promise<void> {
  if (readSession()) await rpc('kz_delete_me');
  keep(null);
  await resetAll();
}

/* ---------- keeping the save in the cloud ---------- */

let totals: { stars: number; avatar: unknown } = { stars: 0, avatar: null };
/** The wallet tells the leaderboard how many stars were earned altogether. */
export const setTotals = (t: { stars: number; avatar: unknown }) => {
  totals = t;
};

let onTaken: () => void = () => undefined;
/** What to do when another device's progress arrives. */
export const onProgressTaken = (f: () => void) => {
  onTaken = f;
};

let running: Promise<void> | null = null;
export function syncNow(): Promise<void> {
  if (!readSession()) return Promise.resolve();
  return (running ??= sync().finally(() => (running = null)));
}

async function sync(): Promise<void> {
  set({ sync: 'busy' });
  try {
    for (let more = true; more; ) {
      const page = await rpc<{ items: CloudItem[]; rev: number; more: boolean }>('kz_pull', { p_since: syncRev() });
      if (page.items.length && (await take(page.items, page.rev))) onTaken();
      more = page.more;
    }
    const { items, sent } = await changes();
    const [results, bonuses, purchases] = await Promise.all([store.results(), store.bonuses(), store.purchases()]);
    const week = weekOf(Date.now());
    const stats = {
      stars: totals.stars,
      solved: results.filter((r) => r.result.solved).length,
      streak: dayRow(results.filter((r) => r.result.solved).map((r) => r.finishedAt), purchases).days,
      weekKey: week.key,
      // The server adds up the heat by itself, from the events; it only needs to know when this week began here.
      weekStart: week.start,
      weekStars: results.filter((r) => r.finishedAt >= week.start).reduce((n, r) => n + (r.stars ?? 0), 0) + bonuses.filter((b) => b.reason === 'duel' && b.at >= week.start).reduce((n, b) => n + b.stars, 0),
      avatar: totals.avatar ?? null,
    };
    for (const batch of batches(items)) await rpc('kz_push', { p_items: batch });
    await rpc('kz_push', { p_items: [], p_stats: stats });
    sent();
    set({ sync: 'idle', syncedAt: Date.now() });
  } catch (e) {
    set({ sync: e instanceof ServerError && e.code === 'offline' ? 'offline' : 'error' });
  }
}

/** Up to 100 items and about 1.5 MB at a time. */
function batches(items: readonly CloudItem[]): CloudItem[][] {
  const out: CloudItem[][] = [];
  let now: CloudItem[] = [], size = 0;
  for (const i of items) {
    const n = JSON.stringify(i.value).length;
    if (now.length && (now.length >= 100 || size + n > 1_500_000)) out.push(now), (now = []), (size = 0);
    now.push(i);
    size += n;
  }
  if (now.length) out.push(now);
  return out;
}

/* ---------- friends and duels ---------- */

/** Server time minus this phone's, so both screens start a race together. */
let skew = 0;
export const serverNow = () => Date.now() + skew;
export const noteTime = (now?: string) => {
  if (now) skew = new Date(now).getTime() - Date.now();
};

export async function refreshSocial(): Promise<void> {
  if (!readSession()) return;
  const social = await rpc<Social>('kz_social');
  noteTime(social.now);
  set({ social });
}

/** An invitation that rings here now. */
export const ringing = (d: Duel) => d.status === 'invited' && !d.mine && !d.acceptedAt;
/** They said yes to my invitation while I was elsewhere, and wait in the room. */
export const calledBack = (d: Duel) => d.status === 'invited' && d.mine && !!d.acceptedAt;
/** How many things wait for this player: invitations and friend requests. */
export const waitingFor = (s: Social | null) =>
  s ? s.asking.filter((a) => !a.mine).length + s.duels.filter(ringing).length : 0;

/** What went wrong, for a person. */
export function sayError(e: unknown): string {
  const code = e instanceof ServerError ? e.code : '';
  if (code === 'offline') return 'אין חיבור לשרת. כדאי לבדוק את האינטרנט ולנסות שוב.';
  if (code === 'taken') return 'השם הזה כבר תפוס. אולי עם מספר או שם נוסף?';
  if (code === 'bad_name') return 'שם משתמש: 2 עד 20 תווים, אותיות ומספרים.';
  if (code === 'same_password') return 'זו כבר הסיסמה הנוכחית. צריך סיסמה אחרת.';
  if (code === 'bad_code') return 'השם או הקוד לא נכונים. הקוד הוא 12 אותיות וספרות, ועובד פעם אחת.';
  if (code === 'bad_password' || code === 'weak_password') return 'הסיסמה צריכה להיות באורך 8 תווים לפחות.';
  if (code === 'invalid_credentials' || code === 'invalid_grant') return 'השם או הסיסמה לא נכונים.';
  if (code === 'slow_down' || (e instanceof ServerError && e.status === 429)) return 'יותר מדי ניסיונות. כדאי לחכות קצת ולנסות שוב.';
  if (code === 'update_app') return 'צריך קודם לעדכן את Krazy: הגדרות, ואז "לבדוק עדכון".';
  if (code === 'not_friends') return 'אפשר להזמין לדו־קרב רק חברים.';
  return 'משהו השתבש בשרת. אפשר לנסות שוב עוד רגע.';
}
