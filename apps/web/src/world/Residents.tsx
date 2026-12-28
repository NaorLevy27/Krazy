import { districtTiles, footprint, itemById, occupancy, RESIDENTS, terrainAt, type Layout } from '@krazy/economy';
import { PixelPerson, isoTile } from '@krazy/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { chatFor, lineFor, nameOf, type ChatterContext } from './chatter';
import type { PixelLook } from '@krazy/ui';
import { gx } from '../app/settings';

/* Residents' looks, by walker. */
const SKINS = ['#F7DCC9', '#EEC6A8', '#D9A47E', '#B07A55', '#F4D3C0'] as const;
const STYLES = ['short', 'long', 'bun', 'curly'] as const;

/*
 * The people of the city. They walk the roads of the open districts, and now and then one
 * heads for a house or a shop, crosses the grass to its door, goes in for a while and comes
 * back out. Each step goes to a neighbouring tile; CSS eases the move, so a slow timer is enough.
 */

const SHIRTS = ['#D98C99', '#8FB3A0', '#E8B86B', '#8FAFCB', '#B39CD0', '#E6967A', '#7FC4C0'];
const HAIR = ['#5E423B', '#2E2523', '#B7835B', '#E2C18D', '#8C5A3C'];
const STEP_MS = 1500;

type Tile = readonly [number, number];

/** Someone with a name of their own out for a walk: the mayor, and the town's regulars. */
export interface CastMember {
  readonly id: string;
  readonly name: string;
  readonly look: PixelLook;
  /** Out and about. A quiet town doesn't have all of them yet. */
  readonly here: boolean;
  /** A sign over the head: the mayor's title, or a mark that something waits. */
  readonly tag?: string;
  readonly badge?: string;
  readonly hot?: boolean;
  readonly cheer?: boolean;
  readonly lines: readonly string[];
}

interface Walker {
  c: number;
  r: number;
  pc: number;
  pr: number;
  /** Tiles still to walk, the last one being the building when heading inside. */
  path?: readonly Tile[];
  /** The building they are walking to. */
  goal?: string;
  /** Stepping through the door this tick. */
  entering?: boolean;
  /** Inside a building until a moment, then out through the door they came in by. */
  inside?: { id: string; until: number; door: Tile };
  shirt: string;
  hair: string;
  /** Offset inside the road tile, so people don't stack on one line. */
  ox: number;
  oy: number;
}

function seeded(n: number) {
  let s = n * 9301 + 49297;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

export interface ResidentSprite {
  key: string;
  depth: number;
  node: JSX.Element;
}

interface Speech {
  text: string;
  until: number;
}

const SAY_MS = 3800;

/** Places people go into: homes, shops and landmarks. Boats and piers stay outside. */
const ENTERABLE = new Set(Object.keys(RESIDENTS).filter((id) => !itemById(id)?.onWater));
const key = (c: number, r: number) => `${c},${r}`;
const NEAR: readonly Tile[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * The walk to any goal tile, not counting the start: roads and paths cost 1 a step, open
 * grass 3, so people keep to the paths she lays and cut across lawns only when they must.
 */
function route(from: Tile, goals: ReadonlySet<string>, walkable: ReadonlySet<string>, paved: ReadonlySet<string>, limit = 1500): Tile[] | null {
  const start = key(from[0], from[1]);
  const cost = new Map<string, number>([[start, 0]]);
  const prev = new Map<string, string>();
  const open: { k: string; c: number; r: number; d: number }[] = [{ k: start, c: from[0], r: from[1], d: 0 }];
  for (let n = 0; open.length && n < limit; n++) {
    // A small grid: picking the cheapest by scan is plenty fast.
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i]!.d < open[best]!.d) best = i;
    const cur = open.splice(best, 1)[0]!;
    if (cur.d > (cost.get(cur.k) ?? Infinity)) continue;
    if (goals.has(cur.k) && cur.k !== start) {
      const out: Tile[] = [];
      for (let at: string | undefined = cur.k; at && at !== start; at = prev.get(at)) {
        const [x, y] = at.split(',').map(Number);
        out.unshift([x!, y!]);
      }
      return out;
    }
    for (const [dc, dr] of NEAR) {
      const c = cur.c + dc, r = cur.r + dr, k = key(c, r);
      if (!walkable.has(k)) continue;
      const d = cur.d + (paved.has(k) ? 1 : 3);
      if (d >= (cost.get(k) ?? Infinity)) continue;
      cost.set(k, d);
      prev.set(k, cur.k);
      open.push({ k, c, r, d });
    }
  }
  return null;
}

/** What a resident asked for, shown over their head. */
export interface Asking {
  readonly resident: number;
  readonly text: string;
  readonly done: boolean;
}

/** Splits a line in two near the middle, so bubbles stay narrow. */
function wrap(text: string): string[] {
  if (text.length <= 20) return [text];
  const mid = Math.floor(text.length / 2);
  let cut = text.lastIndexOf(' ', mid + 4);
  if (cut < 6) cut = text.indexOf(' ', mid);
  return cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : [text];
}

/** Walkers as depth-tagged sprites among the buildings, their speech bubbles on top. */
export function useResidents(
  open: ReadonlySet<number>,
  count: number,
  context: ChatterContext,
  layout: Layout,
  asking: readonly Asking[],
  cast: readonly CastMember[],
  onPerson: (id: string) => void,
): {
  sprites: ResidentSprite[];
  bubbles: JSX.Element[];
  /** How many people are inside each building right now, by placement id. */
  inside: ReadonlyMap<string, number>;
  speakNear(c: number, r: number): boolean;
} {
  const own = cast.length;
  const total = own + count;
  // Streets to wander: the roads, and every path she has laid.
  const roads = useMemo(() => {
    const paths = layout.filter((p) => p.itemId === 'path').map((p) => ({ c: p.c, r: p.r }));
    const list = [...[...open].flatMap((k) => districtTiles(k)).filter((t) => terrainAt(t.c, t.r) === 'road'), ...paths];
    return { list, set: new Set(list.map((t) => `${t.c},${t.r}`)) };
  }, [open, layout]);

  // People go anywhere open: streets and paths first, and across the grass when they feel like it.
  const ground = useMemo(() => {
    const taken = occupancy(layout.filter((p) => !itemById(p.itemId)?.flat || p.itemId === 'wall'));
    const walkable = new Set(roads.set);
    for (const k of open) for (const t of districtTiles(k)) if (terrainAt(t.c, t.r) !== 'water' && !taken.has(key(t.c, t.r))) walkable.add(key(t.c, t.r));
    const places = layout
      .filter((p) => ENTERABLE.has(p.itemId) && p.itemId !== 'path')
      .map((p) => {
        const item = itemById(p.itemId)!;
        const doors = new Map<string, Tile>();
        for (const [c, r] of footprint(item, p.c, p.r))
          for (const [dc, dr] of NEAR) if (walkable.has(key(c + dc, r + dr))) doors.set(key(c + dc, r + dr), [c, r]);
        return { id: p.id, doors };
      })
      .filter((b) => b.doors.size > 0);
    return { walkable, places };
  }, [layout, roads, open]);
  const groundRef = useRef(ground);
  groundRef.current = ground;

  const [walkers, setWalkers] = useState<Walker[]>([]);

  // Keep as many walkers as residents call for, placed on random roads.
  useEffect(() => {
    if (!roads.list.length) return setWalkers([]);
    setWalkers((now) => {
      const ok = (w: Walker) => w.inside || w.path?.length || groundRef.current.walkable.has(key(w.c, w.r));
      // The named ones keep their places at the head of the list, whoever else comes and goes.
      const keep = now.length >= own && now.slice(0, own).every(ok) ? [...now.slice(0, own), ...now.slice(own).filter(ok)].slice(0, total) : [];
      const rand = seeded(keep.length + roads.list.length);
      while (keep.length < total) {
        const t = roads.list[Math.floor(rand() * roads.list.length)]!;
        keep.push({ c: t.c, r: t.r, pc: t.c, pr: t.r, shirt: SHIRTS[keep.length % SHIRTS.length]!, hair: HAIR[keep.length % HAIR.length]!, ox: (rand() - 0.5) * 18, oy: (rand() - 0.5) * 8 });
      }
      return keep;
    });
  }, [roads, ground, total, own]);

  /** Who is in the middle of a talk, and until when: they stand still for it. */
  const talking = useRef(new Map<number, { until: number; to: number }>());

  useEffect(() => {
    if (!walkers.length) return;
    const timer = window.setInterval(() => {
      const { walkable, places } = groundRef.current;
      const now = Date.now();
      setWalkers((all) =>
        all.map((w, i): Walker => {
          if ((talking.current.get(i)?.until ?? 0) > now) return { ...w, pc: w.c, pr: w.r };
          if (w.inside) {
            if (now < w.inside.until) return w;
            // Out through the door, then back towards the road.
            const [dc, dr] = w.inside.door;
            const home = route([dc, dr], roads.set, walkable, roads.set) ?? [];
            return { ...w, inside: undefined, goal: undefined, c: dc, r: dr, pc: w.c, pr: w.r, path: home };
          }
          if (w.entering) {
            return { ...w, entering: false, inside: { id: w.goal!, until: now + 7000 + Math.random() * 14000, door: [w.pc, w.pr] } };
          }
          if (w.path?.length) {
            const [c, r] = w.path[0]!;
            const rest = w.path.slice(1);
            const intoBuilding = rest.length === 0 && w.goal;
            // The way may have been built over since: give up and wander on.
            if (!intoBuilding && !walkable.has(key(c, r))) return { ...w, path: undefined, goal: undefined };
            return { ...w, c, r, pc: w.c, pr: w.r, path: rest, entering: !!intoBuilding };
          }
          // Now and then, somewhere to go: a home, a shop, the library.
          if (places.length && Math.random() < 0.09) {
            const place = places[Math.floor(Math.random() * places.length)]!;
            const way = route([w.c, w.r], new Set(place.doors.keys()), walkable, roads.set);
            if (way) {
              const last = way.length ? way[way.length - 1]! : ([w.c, w.r] as Tile);
              const inside = place.doors.get(key(last[0], last[1]));
              if (inside) return { ...w, path: [...way, inside], goal: place.id };
            }
          }
          // Mostly keep going the same way; turn at junctions; turn back only at dead ends.
          const options = [
            [w.c + 1, w.r],
            [w.c - 1, w.r],
            [w.c, w.r + 1],
            [w.c, w.r - 1],
          ].filter(([c, r]) => walkable.has(`${c},${r}`) && !(c === w.pc && r === w.pr));
          if (Math.random() < 0.12) return w; // a pause to look at the shops
          const ahead = options.find(([c, r]) => c! - w.c === w.c - w.pc && r! - w.r === w.r - w.pr);
          // Streets draw people; a lawn is for a stroll.
          const paved = options.filter(([c, r]) => roads.set.has(key(c!, r!)));
          const turn = paved.length && Math.random() < 0.7 ? paved : options;
          const pick = ahead && Math.random() < 0.7 ? ahead : turn[Math.floor(Math.random() * turn.length)];
          if (!pick) return { ...w, c: w.pc, r: w.pr, pc: w.c, pr: w.r };
          return { ...w, c: pick[0]!, r: pick[1]!, pc: w.c, pr: w.r };
        }),
      );
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, [walkers.length, roads]);

  const [speech, setSpeech] = useState<Map<number, Speech>>(new Map());
  const ctxRef = useRef(context);
  ctxRef.current = context;

  const askingRef = useRef(asking);
  askingRef.current = asking;
  const castRef = useRef(cast);
  castRef.current = cast;
  const speak = useCallback((index: number, text: string) => setSpeech((now) => new Map(now).set(index, { text, until: Date.now() + SAY_MS })), []);
  const say = useCallback(
    (index: number) => {
      const named = castRef.current[index];
      const ask = askingRef.current.find((a) => a.resident + own === index);
      speak(index, named ? gx(named.lines[Math.floor(Math.random() * named.lines.length)]!) : ask ? (ask.done ? gx('תודה! [בואי|בוא] לבקשות התושבים, מחכה לך משהו') : ask.text) : lineFor(ctxRef.current, Math.random));
    },
    [speak, own],
  );
  const walkersRef = useRef(walkers);
  walkersRef.current = walkers;

  // Every few seconds two who are close stop for a word, one speaking and the other answering;
  // with nobody near, someone just says what is on their mind.
  useEffect(() => {
    if (!walkers.length) return;
    const later: number[] = [];
    const talk = window.setInterval(() => {
      const now = Date.now();
      setSpeech((all) => {
        const live = new Map([...all].filter(([, x]) => x.until > now));
        return live.size === all.size ? all : live;
      });
      const out = walkersRef.current;
      const free = (i: number) => !!out[i] && !out[i]!.inside && !out[i]!.entering && (castRef.current[i]?.here ?? true) && (talking.current.get(i)?.until ?? 0) < now;
      const pairs: [number, number][] = [];
      for (let a = 0; a < out.length; a++) for (let b = a + 1; b < out.length; b++) if (free(a) && free(b) && Math.hypot(out[a]!.c - out[b]!.c, out[a]!.r - out[b]!.r) <= 2.3) pairs.push([a, b]);
      // The mayor is good company: a talk with her comes first when there is one.
      const hers = pairs.filter(([a]) => a === 0);
      const from = hers.length && Math.random() < 0.5 ? hers : pairs;
      if (from.length && Math.random() < 0.8) {
        const [x, y] = from[Math.floor(Math.random() * from.length)]!;
        const [a, b] = Math.random() < 0.5 ? [x, y] : [y, x];
        const lines = chatFor(ctxRef.current, a === 0 ? 'mayor' : b === 0 ? 'toMayor' : 'any', Math.random);
        const until = now + 1700 * lines.length + 2200;
        talking.current.set(a, { until, to: b });
        talking.current.set(b, { until, to: a });
        lines.forEach((line, k) => later.push(window.setTimeout(() => speak(k % 2 ? b : a, gx(line)), k * 1700)));
        return;
      }
      const alone = out.map((_, i) => i).filter(free);
      if (alone.length && Math.random() < 0.6) say(alone[Math.floor(Math.random() * alone.length)]!);
    }, 3600);
    return () => {
      window.clearInterval(talk);
      later.forEach((t) => window.clearTimeout(t));
    };
  }, [walkers.length, say, speak]);

  // Her birthday: the moment she arrives, the whole town shouts it, one after another.
  const birthday = !!context.birthday;
  useEffect(() => {
    if (!birthday || !walkers.length) return;
    const timers = walkers.slice(own, own + 14).map((_, i) => window.setTimeout(() => speak(own + i, lineFor(ctxRef.current, Math.random)), 500 + i * 260));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birthday, walkers.length > 0, say]);

  // A tap near a resident makes them say something.
  const speakNear = useCallback(
    (c: number, r: number) => {
      let best = -1, bestD = 2.2;
      walkers.forEach((w, i) => {
        if (w.inside || castRef.current[i]?.here === false) return;
        // The named ones are easier to catch.
        const d = Math.hypot(w.c - c, w.r - r) - (i < own ? 0.4 : 0);
        if (d < bestD) (bestD = d), (best = i);
      });
      if (best < 0) return false;
      if (best < own) onPerson(castRef.current[best]!.id);
      else say(best);
      return true;
    },
    [walkers, say, own, onPerson],
  );

  const asks = new Map(asking.map((a) => [a.resident, a]));
  const nowMs = Date.now();
  const sprites = walkers.map((w, i) => {
    const named = cast[i];
    const talk = talking.current.get(i);
    const facing = talk && talk.until > nowMs ? walkers[talk.to] : undefined;
    const { x, y } = isoTile(w.c, w.r);
    // Face the way they walk.
    const turn = facing ? facing.c - w.c - (facing.r - w.r) : w.c - w.pc - (w.r - w.pr);
    const flip = turn < 0 ? -1 : 1;
    const moving = w.c !== w.pc || w.r !== w.pr;
    const hidden = !!(w.inside || w.entering);
    const ask = asks.get(i - own);
    if (named && !named.here) return { key: `walker-${i}`, depth: 0, node: <g key={`walker-${i}`} /> };
    // Off the road they keep to the middle of the tile, so they line up with doors.
    const ox = w.goal || w.path?.length ? 0 : w.ox;
    const oy = w.goal || w.path?.length ? 0 : w.oy;
    return {
      key: `walker-${i}`,
      depth: w.c + w.r + 0.5,
      node: (
        <g key={`walker-${i}`} className={`city__walker ${hidden ? 'is-inside' : ''}`} style={{ transform: `translate(${x + ox}px, ${y + oy}px)` }}>
          <g transform={`scale(${flip} 1)`}>
            <ellipse cx={0} cy={0} rx={5} ry={2} fill="rgba(94,66,59,0.2)" />
            <PixelPerson look={named?.look ?? { skin: SKINS[i % SKINS.length]!, hair: w.hair, style: STYLES[i % STYLES.length]!, top: w.shirt }} pose={named?.cheer ? 'cheer' : moving ? 'walk' : 'stand'} />
          </g>
          {named?.tag && !hidden && (
            <g transform="translate(0 -36)">
              <rect x={-(named.tag.length * 3.1 + 9)} y={-7} width={named.tag.length * 6.2 + 18} height={13} rx={2} fill="#1d1354" stroke="#ffc928" strokeWidth={1} />
              <text y={2.6} textAnchor="middle" direction="rtl" fontSize={8} fontWeight={700} fill="#ffe98a" fontFamily="Rubik Variable, Krazy Emoji, sans-serif">
                {named.tag}
              </text>
            </g>
          )}
          {named?.badge && !hidden && (
            <g transform="translate(0 -32)" className={named.hot ? 'city__npc-badge is-ready' : 'city__npc-badge'}>
              <circle r={8} fill={named.hot ? '#e0405e' : '#FFFFFF'} stroke="#2a1a4a" strokeWidth={1.2} />
              <text y={3.6} textAnchor="middle" fontSize={named.hot ? 10 : 9} fontWeight={800} fill={named.hot ? '#FFFFFF' : '#76564E'} fontFamily="Rubik Variable, Krazy Emoji, sans-serif">
                {named.badge}
              </text>
            </g>
          )}
          {ask && !hidden && (
            <g className={`city__ask ${ask.done ? 'is-done' : ''}`} transform="translate(0 -31)">
              <circle r={6.2} fill={ask.done ? '#8FB3A0' : '#D98C99'} stroke="#FFFFFF" strokeWidth={1.4} />
              <text y={3.4} textAnchor="middle" fontSize={9} fontWeight={800} fill="#FFFFFF" fontFamily="Rubik Variable, Krazy Emoji, sans-serif">
                {ask.done ? '✓' : '!'}
              </text>
            </g>
          )}
        </g>
      ),
    };
  });

  const inside = new Map<string, number>();
  for (const w of walkers) {
    const id = w.inside?.id ?? (w.entering ? w.goal : undefined);
    if (id) inside.set(id, (inside.get(id) ?? 0) + 1);
  }

  const bubbles = [...speech].flatMap(([i, s]) => {
    const w = walkers[i];
    if (!w || w.inside || s.until < Date.now()) return [];
    const { x, y } = isoTile(w.c, w.r);
    const lines = wrap(s.text);
    const width = Math.min(220, Math.max(...lines.map((l) => l.length)) * 7.4 + 28);
    const height = 22 + lines.length * 16;
    return [
      <g key={`say-${i}`} className="city__bubble" style={{ transform: `translate(${x + w.ox}px, ${y + w.oy - (cast[i]?.tag ? 40 : cast[i]?.badge ? 36 : 22)}px)` }}>
        <g className="city__bubble-pop">
          <path
            d={`M${-width / 2} ${-height} h${width} a8 8 0 0 1 8 8 v${height - 16} a8 8 0 0 1 -8 8 h${-width / 2 + 8} l-6 7 l-2 -7 h${-width / 2 + 2} a8 8 0 0 1 -8 -8 v${-(height - 16)} a8 8 0 0 1 8 -8z`}
            fill="#FFFFFF"
            stroke="#E2CFC7"
            strokeWidth={1}
          />
          <text x={width / 2 - 8} y={-height + 14} fontSize={10.5} fontWeight={700} fill="#B86E7B" fontFamily="Rubik Variable, Krazy Emoji, sans-serif" direction="rtl" textAnchor="start">
            {cast[i]?.name ?? nameOf(i - own)}
          </text>
          {lines.map((line, k) => (
            <text key={k} x={0} y={-height + 30 + k * 16} fontSize={13} fill="#5E423B" fontFamily="Rubik Variable, Krazy Emoji, sans-serif" direction="rtl" textAnchor="middle">
              {line}
            </text>
          ))}
        </g>
      </g>,
    ];
  });

  return { sprites, bubbles, inside, speakNear };
}
