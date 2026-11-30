import { clear, createStore, entries, setMany } from 'idb-keyval';

/*
 * A whole-progress backup: both IndexedDB stores (games in progress; results, purchases,
 * layout, bonuses) and the app's own localStorage keys, as one JSON file she can keep.
 */

export interface Backup {
  readonly app: 'krazy';
  readonly version: 1;
  readonly at: number;
  readonly games: readonly [string, unknown][];
  readonly meta: readonly [string, unknown][];
  readonly local: Readonly<Record<string, string>>;
}

const stores = () => ({ games: createStore('krazy-games', 'games'), meta: createStore('krazy-meta', 'meta') });

export async function exportAll(local: Storage = localStorage): Promise<Backup> {
  const s = stores();
  const [games, meta] = await Promise.all([entries(s.games), entries(s.meta)]);
  const keep: Record<string, string> = {};
  for (let i = 0; i < local.length; i++) {
    const k = local.key(i);
    if (k && k.startsWith('krazy.')) keep[k] = local.getItem(k) ?? '';
  }
  return { app: 'krazy', version: 1, at: Date.now(), games: games.map(([k, v]) => [String(k), v]), meta: meta.map(([k, v]) => [String(k), v]), local: keep };
}

export function isBackup(x: unknown): x is Backup {
  const b = x as Backup;
  return !!b && b.app === 'krazy' && b.version === 1 && Array.isArray(b.games) && Array.isArray(b.meta) && typeof b.local === 'object';
}

/** Replaces everything on this device with the backup. */
export async function importAll(b: Backup, local: Storage = localStorage): Promise<void> {
  const s = stores();
  await Promise.all([clear(s.games), clear(s.meta)]);
  await Promise.all([setMany([...b.games], s.games), setMany([...b.meta], s.meta)]);
  for (const [k, v] of Object.entries(b.local)) if (k.startsWith('krazy.')) local.setItem(k, v);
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
