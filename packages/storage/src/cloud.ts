import { createStore, entries, get, setMany, update, type UseStore } from 'idb-keyval';
import { mergeHeat, type Bonus, type HeatRecord, type Purchase, type ResultRecord, type SavedGame } from './index';

/*
 * The bridge between this device and the player's cloud save. Everything is broken into small
 * items, each with the time it last changed, so two devices merge without either one losing:
 *  - games in progress and settings: the newer one wins;
 *  - results, purchases, bonuses and heat only ever add up.
 */

export type CloudKind = 'game' | 'result' | 'purchase' | 'bonus' | 'heat' | 'doc' | 'local';
export interface CloudItem {
  readonly kind: CloudKind;
  readonly key: string;
  readonly value: unknown;
  readonly at: number;
}

/** Whole documents kept under one key of the meta store. */
const DOCS = ['layout', 'requests', 'favorites', 'seen'] as const;
const LISTS = { result: 'results', purchase: 'purchases', bonus: 'bonuses' } as const;
/** Device-only keys: the session itself, the sync bookkeeping, and what was recently dealt here. */
const PRIVATE = /^krazy\.(account|sync|owner|seen\.)/;
const SYNC_KEY = 'krazy.sync';

interface SyncState {
  /** Server position up to which this device has read. */
  rev: number;
  /** Everything changed before this moment has been sent. */
  pushed: number;
  /** For documents and settings, which carry no time of their own: last seen content and when it changed. */
  marks: Record<string, { h: number; at: number }>;
}

const stores = () => ({ games: createStore('krazy-games', 'games'), meta: createStore('krazy-meta', 'meta') });

function readState(): SyncState {
  try {
    const s = JSON.parse(localStorage.getItem(SYNC_KEY) ?? 'null') as SyncState | null;
    if (s && typeof s.rev === 'number' && typeof s.pushed === 'number' && s.marks && typeof s.marks === 'object') return s;
  } catch {
    // Starts over below.
  }
  return { rev: 0, pushed: 0, marks: {} };
}
const writeState = (s: SyncState) => localStorage.setItem(SYNC_KEY, JSON.stringify(s));

/** Forgets what was synced: the next sync compares everything again. */
export const forgetSync = () => localStorage.removeItem(SYNC_KEY);
/**
 * After a backup is restored: what is on this device now is the newest word on the city and the
 * settings, so the next sync sends it up instead of putting the account's older copy over it.
 */
export async function claimLocal(now = Date.now()): Promise<void> {
  const marks: SyncState['marks'] = {};
  const meta = new Map((await entries<string, unknown>(stores().meta)).map(([k, v]) => [String(k), v]));
  for (const d of DOCS) if (meta.get(d) !== undefined) marks[`doc:${d}`] = { h: hash(JSON.stringify(meta.get(d))), at: now };
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith('krazy.') && !PRIVATE.test(k)) marks[`local:${k}`] = { h: hash(JSON.stringify(localStorage.getItem(k))), at: now };
  }
  writeState({ rev: 0, pushed: 0, marks });
}
export const syncRev = () => readState().rev;

const hash = (text: string) => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) | 0;
  return h;
};

/** What changed on this device since the last push. Call `sent(at)` once the server has it. */
export async function changes(now = Date.now()): Promise<{ items: CloudItem[]; sent(): void }> {
  const s = stores();
  const state = readState();
  const [games, meta] = await Promise.all([entries<string, SavedGame>(s.games), entries<string, unknown>(s.meta)]);
  const items: CloudItem[] = [];
  const since = state.pushed;
  for (const [key, g] of games) if (g?.updatedAt > since) items.push({ kind: 'game', key: String(key), value: { ...g, history: [] }, at: g.updatedAt });
  const byKey = new Map(meta.map(([k, v]) => [String(k), v]));
  for (const r of (byKey.get('results') as ResultRecord[] | undefined) ?? []) if (r.finishedAt > since) items.push({ kind: 'result', key: r.seed, value: r, at: r.finishedAt });
  for (const p of (byKey.get('purchases') as Purchase[] | undefined) ?? []) if (p.at > since) items.push({ kind: 'purchase', key: p.id, value: p, at: p.at });
  for (const b of (byKey.get('bonuses') as Bonus[] | undefined) ?? []) if (b.at > since) items.push({ kind: 'bonus', key: b.id, value: b, at: b.at });
  for (const e of (byKey.get('heat') as HeatRecord[] | undefined) ?? []) if (e.made > since) items.push({ kind: 'heat', key: e.id, value: e, at: e.made });
  const marks = { ...state.marks };
  const mark = (kind: 'doc' | 'local', key: string, value: unknown) => {
    const h = hash(JSON.stringify(value));
    const id = `${kind}:${key}`;
    if (marks[id]?.h !== h) marks[id] = { h, at: now };
    if (marks[id]!.at > since) items.push({ kind, key, value, at: marks[id]!.at });
  };
  for (const d of DOCS) if (byKey.get(d) !== undefined) mark('doc', d, byKey.get(d));
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith('krazy.') && !PRIVATE.test(k)) mark('local', k, localStorage.getItem(k));
  }
  return { items, sent: () => writeState({ ...readState(), pushed: now, marks: { ...readState().marks, ...marks } }) };
}

/** Takes in what other devices saved. Returns whether anything here changed. */
export async function take(items: readonly CloudItem[], rev: number): Promise<boolean> {
  const s = stores();
  const state = readState();
  const marks = { ...state.marks };
  let changed = false;

  const games: [string, SavedGame][] = [];
  for (const i of items) {
    if (i.kind !== 'game') continue;
    const mine = await get<SavedGame>(i.key, s.games);
    const theirs = i.value as SavedGame;
    // A finished game is never reopened by an older device's half-played copy.
    if (!mine || (theirs.updatedAt > mine.updatedAt && !(mine.solved && !theirs.solved))) games.push([i.key, theirs]);
  }
  if (games.length) (changed = true), await setMany(games, s.games);

  for (const kind of ['result', 'purchase', 'bonus'] as const) {
    const fresh = items.filter((i) => i.kind === kind);
    if (!fresh.length) continue;
    const idOf = (x: unknown) => (kind === 'result' ? (x as ResultRecord).seed : (x as Purchase).id);
    await merge(LISTS[kind], s.meta, (have) => {
      const ids = new Set(have.map(idOf));
      const add = fresh.map((i) => i.value).filter((v) => !ids.has(idOf(v)));
      if (add.length) changed = true;
      return add.length ? [...have, ...add] : have;
    });
  }

  const heat = items.filter((i) => i.kind === 'heat').map((i) => i.value as HeatRecord);
  if (heat.length)
    await merge('heat', s.meta, (have) => {
      const all = mergeHeat(have as HeatRecord[], heat);
      if (JSON.stringify(all) !== JSON.stringify(have)) changed = true;
      return all;
    });

  for (const i of items) {
    if (i.kind !== 'doc' && i.kind !== 'local') continue;
    const id = `${i.kind}:${i.key}`;
    if (i.kind === 'doc' && (i.key === 'seen' || i.key === 'favorites')) {
      await merge(i.key, s.meta, (have) => {
        const all = [...new Set([...have, ...((i.value as unknown[]) ?? [])])];
        if (all.length !== have.length) changed = true;
        return all;
      });
      continue;
    }
    // The first sync on a device has no marks yet: the account's own city and settings win.
    if (marks[id] && marks[id]!.at >= i.at) continue;
    marks[id] = { h: hash(JSON.stringify(i.value)), at: i.at };
    changed = true;
    if (i.kind === 'doc') await setMany([[i.key, i.value]], s.meta);
    else if (typeof i.value === 'string' && i.key.startsWith('krazy.') && !PRIVATE.test(i.key)) localStorage.setItem(i.key, i.value);
  }
  writeState({ ...state, rev, marks });
  return changed;
}

const merge = (key: string, store: UseStore, f: (have: unknown[]) => unknown[]) => update<unknown[]>(key, (have) => f(Array.isArray(have) ? have : []), store);
