import { DECOR, dollsOf, NEONS, ROOM_FLOORS, ROOM_WALLS, roomItem, type Avatar, type Doll } from '@krazy/economy';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAvatar } from './avatar';
import { registry } from './games';
import { useSettings } from './settings';
import { useWallet } from './wallet';

/*
 * The player's own arcade. How it is arranged is kept on the phone and goes up with the other
 * krazy.* keys; what is in it comes from what was played and bought. A second key holds the room
 * as friends see it, so that a visit needs nothing worked out on the server.
 */
export interface RoomLook {
  /** Where things were put, by "m:<game>" and "d:<furniture>". */
  readonly at: Readonly<Record<string, readonly [number, number]>>;
  readonly floor: string;
  readonly wall: string;
  readonly neon: string;
  /** Furniture put away. */
  readonly stored: readonly string[];
  /** The dolls in the order the player gave them. */
  readonly order: readonly string[];
}
export interface RoomMachine {
  readonly game: string;
  readonly rank: number;
  readonly points: number;
  /** The best at the hardest level solved. */
  readonly best: { readonly d: number; readonly ms: number } | null;
}
export interface RoomCard {
  readonly v: 1;
  readonly name: string;
  readonly avatar: Avatar;
  readonly look: RoomLook;
  readonly decor: readonly string[];
  readonly machines: readonly RoomMachine[];
  readonly dolls: readonly Doll[];
}
const KEY = 'krazy.room', CARD = 'krazy.room.card';
const PLAIN: RoomLook = { at: {}, floor: ROOM_FLOORS[0]!.id, wall: ROOM_WALLS[0]!.id, neon: NEONS[0]!, stored: [], order: [] };
const heard = new Set<() => void>();
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? '{}';
  } catch {
    return '{}';
  }
};
const parsed = (raw: string): RoomLook => {
  try {
    return { ...PLAIN, ...(JSON.parse(raw) as Partial<RoomLook>) };
  } catch {
    return PLAIN;
  }
};
export function saveLook(change: Partial<RoomLook>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...parsed(read()), ...change }));
  } catch {
    // It stays as it was.
  }
  heard.forEach((f) => f());
}
export function useLook(): RoomLook {
  const raw = useSyncExternalStore((f) => (heard.add(f), () => heard.delete(f)), read);
  return useMemo(() => parsed(raw), [raw]);
}

/** The room as it is now. */
export function useMyRoom(): RoomCard {
  const { mastery, results, purchases, heat, story } = useWallet();
  const avatar = useAvatar(), look = useLook(), { name } = useSettings();
  const machines = useMemo(() => {
    const best = new Map<string, { d: number; ms: number }>();
    for (const r of results) {
      if (!r.result.solved || !(r.result.timeMs > 0)) continue;
      const had = best.get(r.gameId);
      if (!had || r.difficulty > had.d || (r.difficulty === had.d && r.result.timeMs < had.ms)) best.set(r.gameId, { d: r.difficulty, ms: r.result.timeMs });
    }
    return registry.list().flatMap((g): RoomMachine[] => {
      const m = mastery.get(g.meta.id);
      return m && m.rank > 0 ? [{ game: g.meta.id, rank: m.rank, points: m.points, best: best.get(g.meta.id) ?? null }] : [];
    });
  }, [mastery, results]);
  const dolls = useMemo(() => dollsOf({ results, duels: heat.events.filter((e) => e.id.startsWith('duel:') && e.base > 0).map((e) => ({ at: e.at, won: e.why === 'won' })), passed: story.passed }).filter((d) => !d.game || registry.has(d.game)), [results, heat.events, story.passed]);
  const decor = useMemo(() => DECOR.filter((d) => purchases.some((p) => p.itemId === roomItem('item', d.id))).map((d) => d.id), [purchases]);
  return useMemo(() => ({ v: 1, name: name.trim(), avatar, look, decor, machines, dolls }), [name, avatar, look, decor, machines, dolls]);
}
/** Keeps what friends will see up to date. */
export function RoomKeeper() {
  const room = useMyRoom(), { ready } = useWallet();
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => {
      try {
        const now = JSON.stringify(room);
        if (now !== localStorage.getItem(CARD)) localStorage.setItem(CARD, now);
      } catch {
        // Friends see the last one.
      }
    }, 1_500);
    return () => window.clearTimeout(t);
  }, [room, ready]);
  return null;
}
