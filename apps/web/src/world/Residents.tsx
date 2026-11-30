import { districtTiles, footprint, itemById, occupancy, RESIDENTS, terrainAt, type Layout } from '@krazy/economy';
import { PixelPerson, isoTile } from '@krazy/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lineFor, nameOf, type ChatterContext } from './chatter';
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
): {
  sprites: ResidentSprite[];
  bubbles: JSX.Element[];
  /** How many people are inside each building right now, by placement id. */
  inside: ReadonlyMap<string, number>;
  speakNear(c: number, r: number): boolean;
} {
  // Streets to wander: the roads, and every path she has laid.
  const roads = useMemo(() => {
    const paths = layout.filter((p) => p.itemId === 'path').map((p) => ({ c: p.c, r: p.r }));
    const list = [...[...open].flatMap((k) => districtTiles(k)).filter((t) => terrainAt(t.c, t.r) === 'road'), ...paths];
    return { list, set: new Set(list.map((t) => `${t.c},${t.r}`)) };
  }, [open, layout]);

  // People keep to the roads and the paths she lays; a building is visited only if one of
  // them runs past its door.
  const ground = useMemo(() => {
    const walkable = roads.set;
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
  }, [layout, roads]);
  const groundRef = useRef(ground);
  groundRef.current = ground;

  const [walkers, setWalkers] = useState<Walker[]>([]);

  // Keep as many walkers as residents call for, placed on random roads.
  useEffect(() => {
    if (!roads.list.length) return setWalkers([]);
    setWalkers((now) => {
      const ok = (w: Walker) => w.inside || w.path?.length || roads.set.has(`${w.c},${w.r}`);
      const keep = now.filter(ok).slice(0, count);
      const rand = seeded(keep.length + roads.list.length);
      while (keep.length < count) {
        const t = roads.list[Math.floor(rand() * roads.list.length)]!;
        keep.push({ c: t.c, r: t.r, pc: t.c, pr: t.r, shirt: SHIRTS[keep.length % SHIRTS.length]!, hair: HAIR[keep.length % HAIR.length]!, ox: (rand() - 0.5) * 18, oy: (rand() - 0.5) * 8 });
      }
      return keep;
    });
  }, [roads, count]);

  useEffect(() => {
    if (!walkers.length) return;
    const timer = window.setInterval(() => {
      const { walkable, places } = groundRef.current;
      const now = Date.now();
      setWalkers((all) =>
        all.map((w): Walker => {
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
          const onRoad = roads.set.has(key(w.c, w.r));
          if (!onRoad) {
            const back = route([w.c, w.r], roads.set, walkable, roads.set);
            return back ? { ...w, path: back } : w;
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
          ].filter(([c, r]) => roads.set.has(`${c},${r}`) && !(c === w.pc && r === w.pr));
          if (Math.random() < 0.12) return w; // a pause to look at the shops
          const ahead = options.find(([c, r]) => c! - w.c === w.c - w.pc && r! - w.r === w.r - w.pr);
          const pick = ahead && Math.random() < 0.75 ? ahead : options[Math.floor(Math.random() * options.length)];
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
  const say = useCallback((index: number) => {
    const ask = askingRef.current.find((a) => a.resident === index);
    const text = ask ? (ask.done ? gx('תודה! [בואי|בוא] לאסוף את הכוכבים בבקשות') : ask.text) : lineFor(ctxRef.current, Math.random);
    setSpeech((now) => new Map(now).set(index, { text, until: Date.now() + SAY_MS }));
  }, []);

  // Someone speaks up every few seconds, and old bubbles fade out.
  useEffect(() => {
    if (!walkers.length) return;
    const talk = window.setInterval(() => {
      setSpeech((now) => {
        const live = new Map([...now].filter(([, s]) => s.until > Date.now()));
        return live.size === now.size ? now : live;
      });
      if (Math.random() < 0.7) say(Math.floor(Math.random() * walkers.length));
    }, 4200);
    return () => window.clearInterval(talk);
  }, [walkers.length, say]);

  // Her birthday: the moment she arrives, the whole town shouts it, one after another.
  const birthday = !!context.birthday;
  useEffect(() => {
    if (!birthday || !walkers.length) return;
    const timers = walkers.slice(0, 14).map((_, i) => window.setTimeout(() => say(i), 500 + i * 260));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birthday, walkers.length > 0, say]);

  // A tap near a resident makes them say something.
  const speakNear = useCallback(
    (c: number, r: number) => {
      let best = -1, bestD = 2.2;
      walkers.forEach((w, i) => {
        if (w.inside) return;
        const d = Math.hypot(w.c - c, w.r - r);
        if (d < bestD) (bestD = d), (best = i);
      });
      if (best < 0) return false;
      say(best);
      return true;
    },
    [walkers, say],
  );

  const asks = new Map(asking.map((a) => [a.resident, a]));
  const sprites = walkers.map((w, i) => {
    const { x, y } = isoTile(w.c, w.r);
    // Face the way they walk.
    const flip = w.c - w.pc - (w.r - w.pr) < 0 ? -1 : 1;
    const hidden = !!(w.inside || w.entering);
    const ask = asks.get(i);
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
            <PixelPerson look={{ skin: SKINS[i % SKINS.length]!, hair: w.hair, style: STYLES[i % STYLES.length]!, top: w.shirt }} pose={w.path?.length ? 'walk' : 'stand'} />
          </g>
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
    const width = Math.min(190, Math.max(...lines.map((l) => l.length)) * 6.4 + 26);
    const height = 20 + lines.length * 14;
    return [
      <g key={`say-${i}`} className="city__bubble" style={{ transform: `translate(${x + w.ox}px, ${y + w.oy - 22}px)` }}>
        <g className="city__bubble-pop">
          <path
            d={`M${-width / 2} ${-height} h${width} a8 8 0 0 1 8 8 v${height - 16} a8 8 0 0 1 -8 8 h${-width / 2 + 8} l-6 7 l-2 -7 h${-width / 2 + 2} a8 8 0 0 1 -8 -8 v${-(height - 16)} a8 8 0 0 1 8 -8z`}
            fill="#FFFFFF"
            stroke="#E2CFC7"
            strokeWidth={1}
          />
          <text x={width / 2 - 8} y={-height + 13} fontSize={9} fontWeight={700} fill="#B86E7B" fontFamily="Rubik Variable, Krazy Emoji, sans-serif" direction="rtl" textAnchor="start">
            {nameOf(i)}
          </text>
          {lines.map((line, k) => (
            <text key={k} x={0} y={-height + 27 + k * 14} fontSize={11} fill="#5E423B" fontFamily="Rubik Variable, Krazy Emoji, sans-serif" direction="rtl" textAnchor="middle">
              {line}
            </text>
          ))}
        </g>
      </g>,
    ];
  });

  return { sprites, bubbles, inside, speakNear };
}
