import { clear, createStore, entries, setMany } from 'idb-keyval';
import { claimLocal } from './cloud';

/*
 * A whole-progress backup: both IndexedDB stores (games in progress; results, purchases,
 * layout, bonuses, heat) and the app's own localStorage keys, as one JSON file she can keep.
 */

export interface Backup {
  readonly app: 'krazy';
  readonly version: 1;
  readonly at: number;
  readonly games: readonly [string, unknown][];
  readonly meta: readonly [string, unknown][];
  readonly local: Readonly<Record<string, string>>;
}

/** The signed-in account and its sync bookkeeping belong to the device, never to a backup file. */
const DEVICE = /^krazy\.(account|sync|owner)/;

const stores = () => ({ games: createStore('krazy-games', 'games'), meta: createStore('krazy-meta', 'meta') });

export async function exportAll(local: Storage = localStorage): Promise<Backup> {
  const s = stores();
  const [games, meta] = await Promise.all([entries(s.games), entries(s.meta)]);
  const keep: Record<string, string> = {};
  for (let i = 0; i < local.length; i++) {
    const k = local.key(i);
    if (k && k.startsWith('krazy.') && !DEVICE.test(k)) keep[k] = local.getItem(k) ?? '';
  }
  return { app: 'krazy', version: 1, at: Date.now(), games: games.map(([k, v]) => [String(k), v]), meta: meta.map(([k, v]) => [String(k), v]), local: keep };
}

export function isBackup(x: unknown): x is Backup {
  const b = x as Backup;
  const pairs = (v: unknown) => Array.isArray(v) && v.every((e) => Array.isArray(e) && e.length === 2 && typeof e[0] === 'string');
  if (!b || b.app !== 'krazy' || b.version !== 1 || !pairs(b.games) || !pairs(b.meta) || !b.local || typeof b.local !== 'object') return false;
  const lists = ['results', 'purchases', 'bonuses', 'layout', 'seen', 'favorites', 'heat'];
  return b.meta.every(([k, v]) => !lists.includes(k) || Array.isArray(v)) && b.games.every(([, v]) => !!v && typeof v === 'object');
}

/** Replaces everything on this device with the backup. */
export async function importAll(b: Backup, local: Storage = localStorage): Promise<void> {
  const s = stores();
  // Checked before anything is cleared, and put back as it was if writing fails half way.
  if (!isBackup(b)) throw new Error('not a Krazy backup');
  const before = await Promise.all([entries(s.games), entries(s.meta)]);
  const write = async (games: readonly [IDBValidKey, unknown][], meta: readonly [IDBValidKey, unknown][]) => {
    await Promise.all([clear(s.games), clear(s.meta)]);
    await Promise.all([setMany([...games], s.games), setMany([...meta], s.meta)]);
  };
  try {
    await write(b.games as never, b.meta as never);
  } catch (e) {
    await write(before[0], before[1]);
    throw e;
  }
  for (const [k, v] of Object.entries(b.local)) if (k.startsWith('krazy.') && !DEVICE.test(k)) local.setItem(k, v);
  // With an account, everything is compared with the cloud from scratch, and the backup wins.
  await claimLocal();
}

/**
 * Starts over on this device: every game, result, star, purchase, the city and its layout are
 * cleared. `keep` names the localStorage keys that stay (her name and settings).
 */
export async function resetAll(keep: readonly string[] = [], local: Storage = localStorage): Promise<void> {
  const s = stores();
  await Promise.all([clear(s.games), clear(s.meta)]);
  const drop: string[] = [];
  for (let i = 0; i < local.length; i++) {
    const k = local.key(i);
    if (k && k.startsWith('krazy.') && !keep.includes(k)) drop.push(k);
  }
  for (const k of drop) local.removeItem(k);
  // Session leftovers (the shop's last tab and the like).
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith('krazy.')) sessionStorage.removeItem(k);
  } catch {
    // No session storage: nothing to clear.
  }
}
