import { LEAGUES, NEONS, ROOM_FLOORS, ROOM_SIGNS, ROOM_WALLS, setById, SKILL_DOLLS, STORY, type Doll } from '@krazy/economy';
import { inOrder } from '../arcade/Dolls';
import { registry } from '../app/games';
import { SIGN_LONG, type RoomCard } from '../app/room';

/*
 * What stands behind a player in a match: a corner of their arcade. Small, since it goes along
 * with the avatar. Nothing in it counts for the match.
 */
export interface Den {
  readonly wall: string;
  readonly floor: string;
  readonly neon: string;
  readonly frame: string;
  readonly sign: string;
  /** Two machines, the best first; a rank of 5 is gold. */
  readonly top: readonly (readonly [game: string, rank: number])[];
  readonly doll: Doll | null;
  /** A whole set, for the way in. */
  readonly set: string | null;
}
export function denOf(room: RoomCard, whole: readonly string[]): Den {
  const d = inOrder(room.dolls, room.look.order)[0];
  return {
    wall: room.look.wall,
    floor: room.look.floor,
    neon: room.look.neon,
    frame: room.look.frame,
    sign: room.look.sign || room.name,
    top: [...room.machines].sort((a, b) => Number(b.gold ?? false) - Number(a.gold ?? false) || b.rank - a.rank || b.points - a.points).slice(0, 2).map((m) => [m.game, m.gold ? 5 : m.rank] as const),
    doll: d ? { id: d.id, kind: d.kind, tier: d.tier, at: 0, n: 0, next: null, ...(d.game ? { game: d.game } : {}), ...(d.chapter !== undefined ? { chapter: d.chapter } : {}), ...(d.skill ? { skill: d.skill } : {}), ...(d.set ? { set: d.set } : {}), ...(d.week ? { week: d.week } : {}) } : null,
    // The sign that hangs says which, when there is more than one.
    set: whole.includes(room.look.frame) ? room.look.frame : (whole[0] ?? null),
  };
}
/** What came over the net with a rival: only what is known here. */
export function readDen(avatar: unknown): Den | null {
  const x = (avatar as { den?: Partial<Den> } | null)?.den;
  if (!x || typeof x !== 'object') return null;
  const one = (v: unknown, all: readonly string[]) => (all.includes(v as string) ? (v as string) : all[0]!), d = x.doll;
  const known = d && typeof d === 'object' && (d.kind === 'game' ? registry.has(d.game ?? '') : d.kind === 'story' ? STORY[d.chapter ?? -1] : d.kind === 'skill' ? SKILL_DOLLS.some((s) => s.id === d.skill) : d.kind === 'set' ? setById(d.set ?? '') : d.kind === 'season' ? d.week?.key : d.kind === 'league' && d.week && LEAGUES[d.week.league]);
  return {
    wall: one(x.wall, ROOM_WALLS.map((w) => w.id)),
    floor: one(x.floor, ROOM_FLOORS.map((f) => f.id)),
    neon: one(x.neon, NEONS),
    frame: one(x.frame, ROOM_SIGNS.map((s) => s.id)),
    sign: String(x.sign ?? '').slice(0, Math.max(SIGN_LONG, 20)),
    top: (Array.isArray(x.top) ? x.top : []).filter((t) => Array.isArray(t) && registry.has(t[0])).slice(0, 2).map(([g, r]) => [g, Math.max(1, Math.min(5, Math.round(Number(r) || 1)))] as const),
    doll: known ? { ...d!, id: String(d!.id), tier: Math.max(1, Math.min(4, Math.round(Number(d!.tier) || 1))), at: 0, n: 0, next: null } : null,
    set: setById(x.set ?? '') ? x.set! : null,
  };
}
