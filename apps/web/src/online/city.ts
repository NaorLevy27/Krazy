import { city as rules, CITY, isCityKind, type CityKind, type CityResource, type CityState, type CityTarget, type Haul, type StartRefusal } from '@krazy/economy';
import type { Purchase } from '@krazy/storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { store } from '../app/store';
import { online, rpc, syncNow } from './account';
import { ServerError } from './api';

/*
 * The city as the server last told it. The server decides everything; this keeps its answer,
 * shows what has been made since by the server's own clock, and sends what the player asks.
 */

export interface CityReply extends CityState {
  /** The server's time when it answered. */
  readonly now: number;
  readonly version: number;
  /** When this city began. Whatever stood before it belongs to the old one. */
  readonly founded: number;
  readonly stars: number;
  /** Today's wheel has been turned; and how many thank-yous were given today. */
  readonly wheel: boolean;
  readonly thanks: number;
  readonly purchases: readonly Purchase[];
}
export interface CityGift {
  readonly wood: number;
  readonly stone: number;
  readonly item: boolean;
  readonly slice: number | null;
}
interface Answer extends CityReply {
  readonly refused?: StartRefusal | 'trade' | 'gift';
  readonly hauls?: readonly Haul[];
  readonly gift?: CityGift;
  readonly got?: number;
}

/** ready: up to date. offline: the last known city, to look at. out: nobody is signed in. closed: this server has no city yet. */
export type CityLink = 'loading' | 'ready' | 'offline' | 'out' | 'closed';

export interface CityView {
  readonly city: CityReply | null;
  readonly link: CityLink;
}

/** Starts like the session's key, so it is never synced or backed up: it is only this phone's copy. */
const KEPT = 'krazy.account.city';

function kept(): CityReply | null {
  try {
    const k = JSON.parse(localStorage.getItem(KEPT) ?? 'null') as { id: string; city: CityReply } | null;
    return k && k.id === online().session?.id ? k.city : null;
  } catch {
    return null;
  }
}

let view: CityView = { city: kept(), link: 'loading' };
const listeners = new Set<() => void>();
const set = (v: Partial<CityView>) => {
  view = { ...view, ...v };
  listeners.forEach((l) => l());
};

/* The server's clock, carried on by this page's own steady one: changing the phone's time changes nothing. */
let base = view.city?.now ?? 0;
let mark = performance.now();
export const cityNow = () => base + (performance.now() - mark);

/** What is not the city's, and stays through a new start: clothes, furniture, colours. */
const OWN = /^(wear|furn|palette|plush|pack):/;

let onBought: (fresh: readonly Purchase[], startedOver: boolean) => void = () => undefined;
/** What to do when the server has written purchases of the city's (buildings, districts, upgrades). */
export const onCityBought = (f: typeof onBought) => {
  onBought = f;
};
/** Where the player chose to put a building that is just starting. */
export const planned = new Map<CityKind, { c: number; r: number }>();

/** Someone signed in, or out: the last one's city goes, and theirs is asked for. */
export function changePlayer(): void {
  const city = kept();
  base = city?.now ?? 0;
  mark = performance.now();
  planned.clear();
  set({ city, link: online().session ? 'loading' : 'out' });
  if (online().session) void loadCity();
}

let wake = 0;
async function take(a: Answer): Promise<Answer> {
  base = a.now;
  mark = performance.now();
  const { refused: _r, hauls: _h, gift: _g, got: _o, ...city } = a;
  const startedOver = await store.dropPurchases((p) => OWN.test(p.id) || p.at >= city.founded || city.purchases.some((x) => x.id === p.id));
  if (startedOver) localStorage.removeItem('krazy.designs');
  const have = new Set((await store.purchases()).map((p) => p.id));
  const fresh = city.purchases.filter((p) => !have.has(p.id));
  for (const p of fresh) await store.addPurchase(p);
  set({ city, link: 'ready' });
  if (fresh.length || startedOver) onBought(fresh, startedOver);
  try {
    localStorage.setItem(KEPT, JSON.stringify({ id: online().session?.id, city }));
  } catch {
    // Storage off: it is asked for again next time.
  }
  // Back for the news the moment the next work is done.
  window.clearTimeout(wake);
  const next = Math.min(...city.jobs.map((j) => j.end));
  if (Number.isFinite(next) && next - cityNow() < 12 * 3_600_000) wake = window.setTimeout(() => void loadCity(), Math.max(0, next - cityNow()) + 400);
  return a;
}

/** One request at a time: a second tap waits for the first one's answer. */
let line: Promise<unknown> = Promise.resolve();
function ask(fn: string, args: Record<string, unknown> = {}): Promise<Answer | null> {
  const run = async () => {
    if (!online().session) {
      set({ city: null, link: 'out' });
      return null;
    }
    try {
      return await take(await rpc<Answer>(fn, args));
    } catch (e) {
      const status = e instanceof ServerError ? e.status : 0;
      set(status === 404 ? { link: 'closed' } : status === 401 ? { city: null, link: 'out' } : { link: 'offline' });
      return null;
    }
  };
  const p = line.then(run, run);
  line = p;
  return p;
}

export const loadCity = () => ask('kz_city');

export type StartResult = { ok: true } | { ok: false; reason: StartRefusal | 'offline' };

/** Starts the next level of a building, or opens the next district. */
export async function startWork(target: CityTarget, level: number, at?: { c: number; r: number }): Promise<StartResult> {
  if (at && target !== 'land') planned.set(target, at);
  let a = await ask('kz_city_start', { p_target: target, p_level: level });
  if (a?.refused === 'stars') {
    // Stars won a moment ago may not have reached the server yet: send them, and ask once more.
    await syncNow();
    a = await ask('kz_city_start', { p_target: target, p_level: level });
  }
  if (!a) return { ok: false, reason: 'offline' };
  // Asked twice, or on another phone first: the work is there all the same.
  if (a.refused === 'busy' || (a.refused === 'stale' && a.jobs.some((j) => j.target === target && j.level === level))) return { ok: true };
  return a.refused ? { ok: false, reason: a.refused as StartRefusal } : { ok: true };
}

/** Collects one producer, or all of them. Null: no answer from the server. */
export async function collectCity(kind?: CityKind): Promise<readonly Haul[] | null> {
  const a = await ask('kz_city_collect', { p_kind: kind ?? null });
  return a ? (a.hauls ?? []) : null;
}
export async function tradeCity(give: CityResource, amount: number): Promise<number | null> {
  const a = await ask('kz_city_trade', { p_give: give, p_amount: amount });
  return a && !a.refused ? (a.got ?? 0) : null;
}
/** A gift in wood and stone, given once: null when there is none (or no connection). */
export async function giftCity(kind: 'wheel' | 'birthday' | 'collection' | 'request', id?: string): Promise<CityGift | null> {
  const a = await ask('kz_city_gift', { p_kind: kind, p_id: id ?? null });
  return a?.gift ?? null;
}

export function useCity(): CityView {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => view,
  );
}

/** The city's time, moving: for timers and counters. */
export function useCityNow(every = 1000): number {
  const [now, setNow] = useState(cityNow);
  useEffect(() => {
    const t = window.setInterval(() => setNow(cityNow()), every);
    return () => window.clearInterval(t);
  }, [every]);
  return Math.max(now, base);
}

/** What waits in every producer together, in what collecting it would give. */
export function haulsNow(c: CityState, now: number): Haul[] {
  return (Object.keys(CITY.buildings) as CityKind[]).map((k) => rules.haulOf(c, k, now)).filter((h): h is Haul => !!h && h.amount >= 1);
}

export const cityLevelOf = (c: CityState | null, itemId: string) => (c && isCityKind(itemId) ? rules.levelOf(c, itemId) : 0);
