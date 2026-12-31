import { allDolls, cleanAvatar, DECOR, dollsOf, leagueOf, NEONS, ROOM_FLOORS, ROOM_WALLS, roomItem, LEAGUES, readKrazyk, SKILL_DOLLS, STORY, type Avatar, type Doll } from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { usePlaces } from '../online/league';
import { useAvatar } from './avatar';
import { AT_CAMP, useCampKept, useMyCamp, type CampOne } from './camp';
import { ghostOf, type Track } from './ghosts';
import { registry } from './games';
import { topRecord, useRecords } from './records';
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
  readonly best: { readonly d: number; readonly ms: number; readonly p?: Track } | null;
}
export interface RoomCard {
  readonly v: 1;
  readonly name: string;
  readonly avatar: Avatar;
  readonly look: RoomLook;
  readonly decor: readonly string[];
  readonly machines: readonly RoomMachine[];
  readonly dolls: readonly Doll[];
  /** The quickest clean solve at each level, by "zip:3", for a friend to race. */
  readonly times: Readonly<Record<string, readonly [ms: number, track?: Track]>>;
  /** Whom a visitor meets, and in whose garden a snack was left, by friend. Cards from before 8.3 have neither. */
  readonly camp?: readonly CampOne[];
  readonly left?: Readonly<Record<string, string>>;
}
const KEY = 'krazy.room', CARD = 'krazy.room.card';
const PLAIN: RoomLook = { at: {}, floor: ROOM_FLOORS[0]!.id, wall: ROOM_WALLS[0]!.id, neon: NEONS[0]!, stored: [], order: [] };
/** A few points are enough for a friend: the card goes over the net. */
const thin = (p: Track): Track => p.filter((_, i) => i % 2 === 1 || i === p.length - 1);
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

/** The dolls still to earn, whatever is nearest first. */
export function useMissing(): readonly Doll[] {
  const { results, heat, story } = useWallet();
  return useMemo(() => {
    const duels = heat.events.filter((e) => e.id.startsWith('duel:') && e.base > 0).map((e) => ({ at: e.at, won: e.why === 'won' })), { weeks } = leagueOf(heat.events, Date.now());
    const near = (d: Doll) => (d.next ? d.n / d.next : 0);
    return allDolls({ results, duels, passed: story.passed, weeks }, registry.list().map((g) => g.meta.id), localDay().slice(0, 7)).filter((d) => d.tier === 0 && (!d.game || registry.has(d.game))).sort((a, b) => near(b) - near(a));
  }, [results, heat.events, story.passed]);
}
/** The room as it is now. */
export function useMyRoom(): RoomCard {
  const { mastery, results, purchases, heat, story } = useWallet();
  const avatar = useAvatar(), look = useLook(), { name } = useSettings();
  const records = useRecords();
  const machines = useMemo(() => {
    return registry.list().flatMap((g): RoomMachine[] => {
      const m = mastery.get(g.meta.id);
      const top = topRecord(records, g.meta.id), b = top && { d: top.d, ms: top.ms }, ghost = b && ghostOf(g.meta.id, b.d);
      // The way it went, when this phone saw it.
      return m && m.rank > 0 ? [{ game: g.meta.id, rank: m.rank, points: m.points, best: b ? { ...b, ...(ghost && ghost.ms === b.ms ? { p: ghost.p } : {}) } : null }] : [];
    });
  }, [mastery, records]);
  const times = useMemo(() => Object.fromEntries([...records].flatMap(([game, all]) => all.map((r) => {
    const g = ghostOf(game, r.d);
    return [`${game}:${r.d}`, g && g.ms === r.ms ? ([r.ms, thin(g.p)] as const) : ([r.ms] as const)] as const;
  }))), [records]);
  const places = usePlaces(), weeks = useMemo(() => leagueOf(heat.events, Date.now()).weeks, [heat.events]);
  const input = useMemo(() => ({ results, duels: heat.events.filter((e) => e.id.startsWith('duel:') && e.base > 0).map((e) => ({ at: e.at, won: e.why === 'won' })), passed: story.passed, weeks, places }), [results, heat.events, story.passed, weeks, places]);
  const dolls = useMemo(() => dollsOf(input).filter((d) => !d.game || registry.has(d.game)), [input]);
  const decor = useMemo(() => DECOR.filter((d) => purchases.some((p) => p.itemId === roomItem('item', d.id))).map((d) => d.id), [purchases]);
  const camp = useMyCamp(), { left } = useCampKept();
  return useMemo(() => ({ v: 1, name: name.trim(), avatar, look, decor, machines, dolls, times, camp, left: left ?? {} }), [name, avatar, look, decor, machines, dolls, times, camp, left]);
}
/** A friend's room as it came over the net: only what this app knows, whatever is in it. */
export function readCard(raw: unknown): RoomCard | null {
  try {
    const x = (typeof raw === 'string' ? JSON.parse(raw) : raw) as RoomCard | null;
    if (!x || x.v !== 1 || !Array.isArray(x.machines) || !Array.isArray(x.dolls)) return null;
    const num = (n: unknown, top: number) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(top, n)) : 0);
    const machines = x.machines.filter((m) => registry.has(m?.game)).map((m): RoomMachine => {
      const b = m.best, ok = b && num(b.d, 5) >= 1 && num(b.ms, 86_400_000) > 0;
      const p = Array.isArray(b?.p) ? (b.p as Track).slice(0, 20).map(([t, n]) => [num(t, 100), num(n, 100)] as const) : null;
      return { game: m.game, rank: Math.max(1, Math.round(num(m.rank, 4))), points: num(m.points, 1e7), best: ok ? { d: Math.round(b.d), ms: b.ms, ...(p?.length ? { p } : {}) } : null };
    });
    const dolls = x.dolls.slice(0, 120).filter((d) => (d?.kind === 'game' ? registry.has(d.game ?? '') : d?.kind === 'story' ? STORY[d.chapter ?? -1] : d?.kind === 'skill' ? SKILL_DOLLS.some((s) => s.id === d.skill) : d?.kind === 'league' && d.week && LEAGUES[d.week.league])).map((d) => ({ ...d, id: String(d.id), tier: Math.max(1, Math.round(num(d.tier, 4))), at: num(d.at, 1e14), n: num(d.n, 1e7) }));
    const times: Record<string, readonly [number, Track?]> = {};
    // Cards written before 7.9 have none.
    for (const [key, t] of Object.entries(x.times ?? {}).slice(0, 200)) {
      const [game = '', d = ''] = key.split(':');
      if (!registry.has(game) || !/^[1-5]$/.test(d) || !Array.isArray(t) || !(num(t[0], 86_400_000) > 0)) continue;
      const p = Array.isArray(t[1]) ? (t[1] as Track).slice(0, 20).map(([a, b]) => [num(a, 100), num(b, 100)] as const) : null;
      times[key] = p?.length ? [num(t[0], 86_400_000), p] : [num(t[0], 86_400_000)];
    }
    const at: Record<string, readonly [number, number]> = {};
    for (const [id, spot] of Object.entries(x.look?.at ?? {})) if (Array.isArray(spot) && spot.every(Number.isInteger)) at[id] = [spot[0], spot[1]];
    const one = <T,>(v: unknown, all: readonly T[], of: (t: T) => string) => (all.some((t) => of(t) === v) ? (v as string) : of(all[0]!));
    return {
      v: 1,
      name: String(x.name ?? '').slice(0, 24),
      avatar: cleanAvatar(x.avatar as never, { has: () => true } as never),
      look: { at, floor: one(x.look?.floor, ROOM_FLOORS, (f) => f.id), wall: one(x.look?.wall, ROOM_WALLS, (w) => w.id), neon: one(x.look?.neon, NEONS, (n) => n), stored: (x.look?.stored ?? []).map(String), order: (x.look?.order ?? []).map(String) },
      decor: DECOR.filter((d) => x.decor?.includes(d.id)).map((d) => d.id),
      machines,
      dolls,
      times,
      camp: (Array.isArray(x.camp) ? x.camp : []).filter((c) => readKrazyk(c?.key)).slice(0, AT_CAMP).map((c) => ({ key: c.key, form: Math.round(num(c.form, 4)) as 0, shine: c.shine === true })),
      left: Object.fromEntries(Object.entries(x.left ?? {}).filter(([, d]) => /^\d{4}-\d\d-\d\d$/.test(String(d))).slice(0, 60)),
    };
  } catch {
    return null;
  }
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
