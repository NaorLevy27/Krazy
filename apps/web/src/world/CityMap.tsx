import { depthSorted, district, districtAt, districtOfRoad, districtTiles, itemById, tierOf, occupancy, population, terrainAt, walkersFor, type Layout } from '@krazy/economy';
import { IsoFootprint, IsoItem, isoTile, isGroundItem, PixelPerson, PixelSite, PixelTile, PixelWall, TH, tileAt, TW } from '@krazy/ui';
import type { ChatterContext } from './chatter';
import type { Avatar } from '@krazy/economy';
import { lookOf } from './AvatarArt';
import { useResidents, type Asking, type CastMember } from './Residents';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';

export interface CityMapHandle {
  zoomBy(factor: number): void;
  focusTile(c: number, r: number, k?: number): void;
  overview(): void;
}

export interface Ghost {
  itemId: string;
  c: number;
  r: number;
  ok: boolean;
}

export interface Lock {
  district: number;
  label: string;
}

/** A district's name, floated over it when the map is zoomed out. */
export interface DistrictLabel {
  district: number;
  name: string;
}

interface Props {
  layout: Layout;
  open: ReadonlySet<number>;
  /** Districts drawn on the map: the open ones and the next behind fog. */
  visible: readonly number[];
  locks: Lock[];
  /** Names of the open districts, shown when zoomed out. */
  names?: readonly DistrictLabel[];
  selectedId: string | null;
  ghost: Ghost | null;
  /** Placement whose ghost is being shown (hidden at its old spot while dragging). */
  draggingId: string | null;
  lit: boolean;
  freshId: string | null;
  onTap(tile: { c: number; r: number }, hitId: string | null): void;
  /** What the residents know about her day, for what they say. */
  chatter: ChatterContext;
  /** Upgrade levels by placement id, drawn on the map. */
  levels?: ReadonlyMap<string, number>;
  /** The mayor and the town's regulars, out for a walk; and what a tap on one does. */
  cast?: readonly CastMember[];
  onPerson?(id: string): void;
  /** What residents asked for, shown over their heads. */
  asking: readonly Asking[];
  /** While building or laying paths, a tap is for the tile, never a chat with a resident. */
  editing?: boolean;
  onDrag(id: string, tile: { c: number; r: number }, phase: 'start' | 'move' | 'end'): void;
  /** Buildings still going up, by placement id: how far along each is, 0–2. */
  sites?: ReadonlyMap<string, number>;
  /** Buildings with workers on them right now. */
  busy?: ReadonlySet<string>;
  /** How far the next district has been cleared, 0–1. */
  cleared?: number;
  hall?: number;
  /** People with suitcases at the way in, and what a tap on them does. */
  waiting?: number;
  onWaiting?(): void;
  /** People living in the city's own homes. */
  housed?: number;
  /** Drawn over the buildings, in the map's own space (counters, timers). */
  overlay?: ReactNode;
}

const MIN_K = 0.35;
const MAX_K = 2.4;
/** District names appear once the map is zoomed out past this. */
const NAMES_BELOW_K = 0.8;
const HW = TW / 2;
const HH = TH / 2;
/** First and last land tile of a district, both axes. */
const bounds = (k: number): [number, number, number, number] => {
  const d = district(k);
  return [d.cx * 7, d.cx * 7 + 5, d.cy * 7, d.cy * 7 + 5];
};

const sizeOf = (itemId: string) => itemById(itemId)?.size ?? 1;
const centerOf = (itemId: string, c: number, r: number) => {
  const s = sizeOf(itemId);
  return isoTile(c + (s - 1) / 2, r + (s - 1) / 2);
};

interface View {
  tx: number;
  ty: number;
  k: number;
}

export const CityMap = forwardRef<CityMapHandle, Props>(function CityMap(
  { layout, open, visible, locks, names = [], selectedId, ghost, draggingId, lit, freshId, onTap, onDrag, chatter, asking, editing, levels, cast = NOBODY, onPerson = nothing, sites, busy, cleared = 0, hall = 1, waiting = 0, onWaiting, housed = 0, overlay },
  ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ tx: 0, ty: 0, k: 1 });
  const viewRef = useRef(view);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<
    | { kind: 'pan'; x: number; y: number; view: View; moved: boolean }
    | { kind: 'pinch'; d: number; mid: { x: number; y: number }; view: View }
    | { kind: 'drag'; id: string; dc: number; dr: number; last: { c: number; r: number } }
    | null
  >(null);
  const lastTap = useRef({ t: 0, x: 0, y: 0 });

  const apply = useCallback((v: View) => {
    const k = Math.min(MAX_K, Math.max(MIN_K, v.k));
    const next = { ...v, k };
    viewRef.current = next;
    setView(next);
  }, []);

  const size = () => {
    const rect = host.current?.getBoundingClientRect();
    return { w: rect?.width ?? 390, h: rect?.height ?? 700, left: rect?.left ?? 0, top: rect?.top ?? 0 };
  };

  const toMap = (clientX: number, clientY: number) => {
    const { left, top } = size();
    const v = viewRef.current;
    return { x: (clientX - left - v.tx) / v.k, y: (clientY - top - v.ty) / v.k };
  };

  const focusTile = useCallback(
    (c: number, r: number, k = viewRef.current.k) => {
      const { w, h } = size();
      const p = isoTile(c, r);
      apply({ k, tx: w / 2 - p.x * k, ty: h * 0.48 - p.y * k });
    },
    [apply],
  );

  const zoomAround = useCallback(
    (factor: number, sx: number, sy: number) => {
      const v = viewRef.current;
      const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor));
      const f = k / v.k;
      apply({ k, tx: sx - (sx - v.tx) * f, ty: sy - (sy - v.ty) * f });
    },
    [apply],
  );

  useImperativeHandle(ref, () => ({
    zoomBy: (f) => {
      const { w, h } = size();
      zoomAround(f, w / 2, h / 2);
    },
    focusTile,
    overview: () => {
      const { w } = size();
      const cs = visible.flatMap((k) => { const [c0, c1, r0, r1] = bounds(k); return [c0 - r1, c1 - r0]; });
      const span = Math.max(...cs) - Math.min(...cs) + 2;
      const mid = visible.reduce((acc, k) => { const [c0, c1, r0, r1] = bounds(k); return { c: acc.c + (c0 + c1) / 2, r: acc.r + (r0 + r1) / 2 }; }, { c: 0, r: 0 });
      focusTile(mid.c / visible.length, mid.r / visible.length, Math.max(MIN_K, Math.min(1, (w / (span * HW)) * 0.92)));
    },
  }));

  // First view: the street district, close enough to see the houses.
  useEffect(() => {
    focusTile(3, 3, 0.95);
  }, [focusTile]);

  const occ = useMemo(() => occupancy(layout), [layout]);

  /** Which sides of a wall meet another wall. */
  const joined = (c: number, r: number) => {
    const at = (x: number, y: number) => layout.some((p) => p.itemId === 'wall' && p.c === x && p.r === y && p.id !== draggingId);
    return (at(c + 1, r) ? 1 : 0) | (at(c - 1, r) ? 2 : 0) | (at(c, r + 1) ? 4 : 0) | (at(c, r - 1) ? 8 : 0);
  };

  /**
   * What a finger is on. A tap on a roof checks a few tiles forward, and the homes and the town
   * hall, which rise far above their tile, answer over their whole height. The front one wins.
   */
  const hitAt = (m: { x: number; y: number }): string | null => {
    const t = tileAt(m.x, m.y);
    let best: { id: string; depth: number } | null = null;
    for (let k = 0; k <= 3 && !best; k++) {
      const id = occ.get(`${t.c + k},${t.r + k}`);
      if (id) best = { id, depth: t.c + t.r + 2 * k };
    }
    for (const p of layout) {
      const tall = TALL[p.itemId]?.[Math.min(5, levels?.get(p.id) ?? 1) - 1];
      if (!tall || sites?.has(p.id)) continue;
      const at = centerOf(p.itemId, p.c, p.r);
      const depth = p.c + p.r + sizeOf(p.itemId) - 1;
      if (Math.abs(m.x - at.x) <= 26 && m.y <= at.y && m.y >= at.y - tall && (!best || depth > best.depth)) best = { id: p.id, depth };
    }
    return best?.id ?? null;
  };

  const onPointerDown = (e: RPointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const { left, top } = size();
      gesture.current = {
        kind: 'pinch',
        d: Math.hypot(a.x - b.x, a.y - b.y),
        mid: { x: (a.x + b.x) / 2 - left, y: (a.y + b.y) / 2 - top },
        view: viewRef.current,
      };
      return;
    }
    const m = toMap(e.clientX, e.clientY);
    const t = tileAt(m.x, m.y);
    const hit = hitAt(m);
    if (selectedId && hit === selectedId) {
      const p = layout.find((x) => x.id === selectedId)!;
      gesture.current = { kind: 'drag', id: selectedId, dc: t.c - p.c, dr: t.r - p.r, last: { c: p.c, r: p.r } };
      onDrag(selectedId, { c: p.c, r: p.r }, 'start');
      return;
    }
    gesture.current = { kind: 'pan', x: e.clientX, y: e.clientY, view: viewRef.current, moved: false };
  };

  const onPointerMove = (e: RPointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.kind === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const { left, top } = size();
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2 - left, y: (a.y + b.y) / 2 - top };
      const k = Math.min(MAX_K, Math.max(MIN_K, g.view.k * (d / g.d)));
      const f = k / g.view.k;
      apply({ k, tx: mid.x - (g.mid.x - g.view.tx) * f, ty: mid.y - (g.mid.y - g.view.ty) * f });
    } else if (g.kind === 'pan') {
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (Math.hypot(dx, dy) > 6) g.moved = true;
      if (g.moved) apply({ ...g.view, tx: g.view.tx + dx, ty: g.view.ty + dy });
    } else if (g.kind === 'drag') {
      const m = toMap(e.clientX, e.clientY);
      const t = tileAt(m.x, m.y);
      const next = { c: t.c - g.dc, r: t.r - g.dr };
      if (next.c !== g.last.c || next.r !== g.last.r) {
        g.last = next;
        onDrag(g.id, next, 'move');
      }
    }
  };

  const onPointerUp = (e: RPointerEvent) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (g?.kind === 'drag') {
      onDrag(g.id, g.last, 'end');
      gesture.current = null;
      return;
    }
    if (g?.kind === 'pinch') {
      // Lifting one finger of a pinch should not turn into a pan jump.
      gesture.current = pointers.current.size === 1 ? null : g;
      return;
    }
    if (g?.kind === 'pan' && !g.moved) {
      const now = performance.now();
      const { left, top } = size();
      if (now - lastTap.current.t < 300 && Math.hypot(e.clientX - lastTap.current.x, e.clientY - lastTap.current.y) < 24) {
        zoomAround(1.6, e.clientX - left, e.clientY - top);
        lastTap.current.t = 0;
      } else {
        lastTap.current = { t: now, x: e.clientX, y: e.clientY };
        const m = toMap(e.clientX, e.clientY);
        const t = tileAt(m.x, m.y);
        const hit = hitAt(m);
        // An empty spot near a resident is a chance to hear what they have to say.
        if (editing || hit || !people.speakNear(t.c, t.r)) onTap(t, hit);
      }
    }
    gesture.current = null;
  };

  const onWheel = (e: React.WheelEvent) => {
    const { left, top } = size();
    zoomAround(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - left, e.clientY - top);
  };

  const tiles = useMemo(() => {
    const all = visible.flatMap((k) => districtTiles(k));
    const have = new Set(all.map((t) => `${t.c},${t.r}`));
    all.sort((a, b) => a.c + a.r - (b.c + b.r) || a.c - b.c);
    const isWater = (c: number, r: number) => terrainAt(c, r) === 'water';
    const land = (c: number, r: number) => have.has(`${c},${r}`) && !isWater(c, r);
    const STEPS = [[1, 0, 1], [-1, 0, 2], [0, 1, 4], [0, -1, 8]] as const;
    const shoreOf = (c: number, r: number) => STEPS.reduce((m, [dc, dr, bit]) => (land(c + dc, r + dr) ? m | bit : m), 0);
    // How far a water tile is from land, up to 2: the open sea gets deeper.
    const depthOf = (c: number, r: number) => {
      for (let d = 1; d <= 2; d++) for (let dc = -d; dc <= d; dc++) for (let dr = -d; dr <= d; dr++) if (land(c + dc, r + dr)) return d - 1;
      return 2;
    };
    const wetSand = (c: number, r: number) => STEPS.some(([dc, dr]) => have.has(`${c + dc},${r + dr}`) && isWater(c + dc, r + dr));
    const mine = all.map(({ c, r }) => {
      const t = terrainAt(c, r);
      const closed = !open.has(districtAt(c, r) ?? districtOfRoad(c, r) ?? -1);
      const shore = t === 'water' ? shoreOf(c, r) : t === 'beach' && wetSand(c, r) ? 1 : 0;
      return <PixelTile key={`${c},${r}`} c={c} r={r} terrain={closed && t !== 'water' ? 'forest' : t} shore={shore} depth={t === 'water' ? depthOf(c, r) : 0} left={false} right={false} />;
    });
    // The land around: grass that runs on, and the sea where the beach meets it.
    const around: JSX.Element[] = [];
    const edge = rim(all, have);
    const wets = edge.filter((t) => t.wet).map((t) => isoTile(t.c, t.r));
    if (wets.length > 0) {
      // The open sea: past the last tiles it runs on in one colour, along the same coast line.
      const l = wets.reduce((a, b) => (b.x < a.x ? b : a));
      const e = wets.reduce((a, b) => (b.x > a.x ? b : a));
      around.push(<path key="sea" d={`M${l.x} ${l.y}L${l.x - 8000} ${l.y - 4000}V9000H${e.x + 8000}V${e.y - 4000}L${e.x} ${e.y}Z`} fill={DEEP_SEA} />);
    }
    for (const { c, r, wet } of edge) around.push(<PixelTile key={`o${c},${r}`} c={c} r={r} terrain={wet ? 'water' : 'street'} shore={0} depth={2} left={false} right={false} />);
    return [...around, ...mine];
  }, [visible, open]);

  /** Trees beyond the city, and thick over the district that is still closed. */
  const woods = useMemo(() => {
    const all = visible.flatMap((k) => districtTiles(k));
    const have = new Set(all.map((t) => `${t.c},${t.r}`));
    const out: { key: string; depth: number; node: JSX.Element }[] = [];
    const plant = (c: number, r: number, thick: number) => {
      const h = ((c * 73856093) ^ (r * 19349663)) >>> 0;
      if (h % 100 >= thick) return;
      const { x, y } = isoTile(c, r);
      const id = h % 7 === 0 ? 'bush' : 'tree';
      out.push({ key: `w${c},${r}`, depth: c + r, node: <g key={`w${c},${r}`} className="city__woods"><IsoItem id={id} x={x + ((h >> 5) % 13) - 6} y={y + ((h >> 9) % 7) - 3} lit={lit} /></g> });
    };
    for (const { c, r, wet, far } of rim(all, have)) if (!wet && far > 1) plant(c, r, 62);
    for (const { c, r } of all) {
      const k = districtAt(c, r);
      if (k !== null && !open.has(k) && terrainAt(c, r) !== 'water') plant(c, r, 88 - cleared * 88);
    }
    return out;
  }, [visible, open, lit, cleared]);

  const selected = layout.find((p) => p.id === selectedId);
  const sorted = depthSorted(layout);
  // A walker for every few residents, capped so older phones keep up.
  const people = useResidents(open, walkersFor(population(layout, housed)), chatter, layout, asking, cast, onPerson);

  return (
    <div
      ref={host}
      className={`city ${lit ? 'is-dusk' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
    >
      <svg className="city__svg" role="img" aria-label="מפת העיר">
        <g transform={`translate(${view.tx} ${view.ty}) scale(${view.k})`}>
          {tiles}

          {/* Paths lie on the ground, under everything that stands. */}
          {sorted
            .filter((p) => isGroundItem(p.itemId) && p.id !== draggingId)
            .map((p) => {
              const { x, y } = isoTile(p.c, p.r);
              return (
                <g key={p.id} className={`city__item city__path ${p.id === selectedId ? 'is-selected' : ''} ${p.id === freshId ? 'is-fresh' : ''}`}>
                  <IsoItem id={p.itemId} x={x} y={y} lit={lit} />
                </g>
              );
            })}

          {selected && !draggingId && <IsoFootprint c={selected.c} r={selected.r} size={sizeOf(selected.itemId)} tone="select" />}
          {ghost && <IsoFootprint c={ghost.c} r={ghost.r} size={sizeOf(ghost.itemId)} tone={ghost.ok ? 'ok' : 'bad'} />}

          {[
            ...sorted
              .filter((p) => p.id !== draggingId && !isGroundItem(p.itemId))
              .map((p) => {
                const { x, y } = centerOf(p.itemId, p.c, p.r);
                const size = sizeOf(p.itemId);
                return {
                  key: p.id,
                  depth: p.c + p.r + (size - 1),
                  node: (
                    <g key={p.id} data-item={p.itemId} className={`city__item ${p.id === selectedId ? 'is-selected' : ''} ${p.id === freshId ? 'is-fresh' : ''}`}>
                      {p.itemId === 'wall' ? (
                        <PixelWall x={x} y={y} mask={joined(p.c, p.r)} level={hall} />
                      ) : sites?.has(p.id) ? (
                        <PixelSite x={x} y={y} stage={sites.get(p.id)!} itemId={p.itemId} lit={lit} />
                      ) : (
                        <IsoItem id={p.itemId} x={x} y={y} flip={p.flip} lit={lit} level={tierOf(p.itemId, levels?.get(p.id) ?? 1)} size={size} />
                      )}
                    </g>
                  ),
                };
              }),
            ...people.sprites,
            ...woods,
            ...(waiting > 0 && !editing
              ? [
                  {
                    key: 'families',
                    depth: 40,
                    node: (
                      <g key="families" className="city__wait" role="button" aria-label={`${waiting} אנשים מחכים לבית`} transform={`translate(${isoTile(6, 2).x} ${isoTile(6, 2).y})`} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={onWaiting}>
                        <rect x={-46} y={-62} width={92} height={74} fill="transparent" />
                        {FAMILY.slice(0, Math.min(FAMILY.length, Math.ceil(waiting / 3) + 1)).map((look, i) => (
                          <g key={i} transform={`translate(${-24 + i * 16} ${i % 2 ? 5 : -2})`}>
                            <g className={i % 2 ? 'is-hop' : ''}>
                              <PixelPerson look={look} pose={i % 2 ? 'cheer' : 'stand'} />
                            </g>
                            <path d="M7 -8h8v8h-8zM9 -10h4v2h-4z" fill={i % 2 ? '#2f6fb5' : '#c8453b'} stroke="#2a1a4a" strokeWidth={1} />
                          </g>
                        ))}
                        <g transform="translate(0 -44)">
                          <path d="M-31 -12h62v21h-24l-7 7l-7 -7h-24z" fill="#ffffff" stroke="#2a1a4a" strokeWidth={2} />
                          <text y={3} textAnchor="middle" direction="rtl" fontSize={12.5} fontWeight={800} fill="#2a1a4a" fontFamily="Rubik Variable, Krazy Emoji, sans-serif">
                            🏠 {waiting}
                          </text>
                        </g>
                      </g>
                    ),
                  },
                ]
              : []),
            // The builders, hammering in front of what they are working on.
            ...sorted.filter((p) => busy?.has(p.id) && p.id !== draggingId).map((p) => {
              const { x, y } = centerOf(p.itemId, p.c, p.r);
              const s = sizeOf(p.itemId);
              return {
                key: `work-${p.id}`,
                depth: p.c + p.r + (s - 1) * 2 + 0.7,
                node: (
                  <g key={`work-${p.id}`} pointerEvents="none">
                    {[-1, 1].slice(0, s).map((side) => (
                      <g key={side} transform={`translate(${x + side * 17 * s} ${y + 12 * s}) scale(${-side} 1)`}>
                        <g className="city__builder">
                          <PixelPerson look={BUILDER} />
                        </g>
                        <g className="city__hammer">
                          <rect x={5} y={-15} width={2} height={9} fill="#6b4b3c" />
                          <rect x={2} y={-18} width={8} height={4} fill="#cfc6bd" stroke="#2a1a4a" strokeWidth={0.8} />
                        </g>
                      </g>
                    ))}
                  </g>
                ),
              };
            }),
            // Someone sits on every bench and picnic table once the town has people.
            ...(population(layout, housed) > 0 ? sorted.filter((p) => (p.itemId === 'bench' || p.itemId === 'picnic') && p.id !== draggingId) : []).map((p) => {
              const { x, y } = centerOf(p.itemId, p.c, p.r);
              return {
                key: `sit-${p.id}`,
                depth: p.c + p.r + 0.3,
                node: (
                  <g key={`sit-${p.id}`} className="city__sitter" transform={`translate(${x + (p.flip ? 3 : -3)} ${y - 3})`} pointerEvents="none">
                    <PixelPerson look={lookOf(SITTERS.at(hashOf(p.id) % SITTERS.length)!)} pose="sit" />
                  </g>
                ),
              };
            }),
          ]
            .sort((a, b) => a.depth - b.depth)
            .map((s) => s.node)}

          {/* A few butterflies over the flower beds and bushes, by day. */}
          {!lit &&
            sorted
              .filter((p) => p.itemId === 'flower-bed' || p.itemId === 'bush')
              .slice(0, 6)
              .map((p, i) => {
                const { x, y } = centerOf(p.itemId, p.c, p.r);
                return (
                  <g key={`fly-${p.id}`} className="city__fly" transform={`translate(${x} ${y - 20})`} pointerEvents="none" style={{ animationDelay: `${-i * 1.7}s` }}>
                    <g className="city__fly-path" style={{ animationDelay: `${-i * 2.3}s` }}>
                      <path className="city__wing" d="M0 0c-3 -4 -6 -3 -5 0c-1 3 2 4 5 0z" fill={BUTTERFLY.at(i % BUTTERFLY.length)} />
                      <path className="city__wing is-right" d="M0 0c3 -4 6 -3 5 0c1 3 -2 4 -5 0z" fill={BUTTERFLY.at(i % BUTTERFLY.length)} />
                    </g>
                  </g>
                );
              })}

          {/* Now and then a few birds cross the sky, by day. */}
          {!lit && open.size > 0 && (() => {
            const home = isoTile(district(Math.max(...open)).cx * 7 + 2, district(Math.max(...open)).cy * 7 + 2);
            return (
              <g className="city__birds" transform={`translate(${home.x - 260} ${home.y - 150})`} pointerEvents="none">
                <g className="city__birds-path">
                  <path d="M0 0q4 -4 8 0q4 -4 8 0" className="city__bird" />
                  <path d="M14 -10q3 -3 6 0q3 -3 6 0" className="city__bird" style={{ animationDelay: '-0.3s' }} />
                  <path d="M-12 -14q3 -3 6 0q3 -3 6 0" className="city__bird" style={{ animationDelay: '-0.6s' }} />
                </g>
              </g>
            );
          })()}

          {ghost && (() => {
            const { x, y } = centerOf(ghost.itemId, ghost.c, ghost.r);
            const flip = layout.find((p) => p.id === draggingId)?.flip;
            return (
              <g className="city__ghost" opacity={ghost.ok ? 0.85 : 0.5}>
                <IsoItem id={ghost.itemId} x={x} y={y} flip={flip} lit={lit} />
              </g>
            );
          })()}

          {sorted.map((p) => {
            const n = people.inside.get(p.id);
            if (!n || p.id === draggingId) return null;
            const { x, y } = centerOf(p.itemId, p.c, p.r);
            const lift = sizeOf(p.itemId) === 2 ? 70 : 46;
            return (
              <g key={`in-${p.id}`} className="city__inside" transform={`translate(${x} ${y - lift})`} aria-label={`${n} בפנים`}>
                <rect x={-15} y={-9} width={30} height={18} rx={9} fill="#FFFFFF" stroke="#EADBD4" />
                <g transform="translate(-7 0)" fill="#B86E7B">
                  <circle cy={-3.2} r={2.3} />
                  <path d="M-3.6 5a3.6 3.6 0 017.2 0z" />
                </g>
                <text x={5} y={4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#5E423B" fontFamily="Rubik Variable, Krazy Emoji, sans-serif">
                  {n}
                </text>
              </g>
            );
          })}

          {people.bubbles}
          {overlay}

          {/* Zoomed out, each district shows its name (and what it still needs), at a size that
              stays readable however far out the map is. */}
          {view.k < NAMES_BELOW_K &&
            names.map((n) => {
              const [c0, c1, r0, r1] = bounds(n.district);
              const p = isoTile((c0 + c1) / 2, (r0 + r1) / 2);
              const w = n.name.length * 9.5 + 28;
              const h = 28;
              return (
                <g key={`name-${n.district}`} transform={`translate(${p.x} ${p.y}) scale(${0.85 / view.k})`} className="city__name" pointerEvents="none">
                  <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill="#FFFFFF" fillOpacity={0.92} stroke="#EADBD4" />
                  <text y={5} textAnchor="middle" direction="rtl" fontSize={15} fontWeight={600} fill="#5E443E" fontFamily="Rubik Variable, Krazy Emoji, sans-serif">
                    {n.name}
                  </text>
                </g>
              );
            })}

          {locks.map((lock) => {
            const [c0, c1, r0, r1] = bounds(lock.district);
            const p = isoTile((c0 + c1) / 2, (r0 + r1) / 2);
            const w = Math.max(140, lock.label.length * 7.4 + 44);
            // Never smaller on screen than at full size, so it can be read zoomed out.
            const grow = Math.min(1.8, Math.max(1, 1 / view.k));
            // A label half out of the screen slides in, so its words are never cut.
            const wide = window.innerWidth, half = (w / 2) * grow * view.k + 6;
            const sx = view.tx + view.k * p.x;
            const x = sx > -half && sx < wide + half ? (Math.min(wide - half, Math.max(half, sx)) - view.tx) / view.k : p.x;
            return (
              <g key={lock.district} transform={`translate(${x} ${p.y}) scale(${grow})`} className="city__lock">
                <rect x={-w / 2} y={-18} width={w} height={36} rx={18} fill="#FFFFFF" stroke="#EADBD4" />
                <g transform={`translate(${w / 2 - 26} -9)`} fill="none" stroke="#76564E" strokeWidth={1.6} strokeLinecap="round">
                  <rect x={2} y={7} width={14} height={10} rx={3} />
                  <path d="M5.5 7V5a3.5 3.5 0 017 0v2" />
                </g>
                <text x={-12} y={5} textAnchor="middle" direction="rtl" fontSize={12.5} fontWeight={500} fill="#76564E" fontFamily="Rubik Variable, Krazy Emoji, sans-serif">
                  {lock.label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
});

/** The tiles around the city, four deep: how far out each is, and whether it is the sea going on. */
function rim(all: readonly { c: number; r: number }[], have: ReadonlySet<string>): { c: number; r: number; far: number; wet: boolean }[] {
  const out = new Map<string, { c: number; r: number; far: number; wet: boolean }>();
  for (const t of all) {
    const wet = terrainAt(t.c, t.r) === 'water';
    for (let dc = -4; dc <= 4; dc++)
      for (let dr = -4; dr <= 4; dr++) {
        const c = t.c + dc, r = t.r + dr, key = `${c},${r}`;
        if (have.has(key)) continue;
        const far = Math.max(Math.abs(dc), Math.abs(dr));
        const was = out.get(key);
        if (!was || far < was.far || (far === was.far && wet && !was.wet)) out.set(key, { c, r, far, wet });
      }
  }
  return [...out.values()].sort((a, b) => a.c + a.r - (b.c + b.r));
}

const FAMILY = [
  { skin: '#F7DCC9', hair: '#76564E', style: 'long', top: '#E9A3AE' },
  { skin: '#D9A47E', hair: '#3B2A25', style: 'short', top: '#5C86B8' },
  { skin: '#EEC6A8', hair: '#E2B866', style: 'bun', top: '#8FD14F' },
  { skin: '#B07A55', hair: '#1B1B26', style: 'curly', top: '#F2B705' },
] as const;

const BUILDER = { skin: '#EEC6A8', hair: '#76564E', style: 'short', top: '#F2B705', cut: 'overalls', hatArt: { s: 'cap', c: '#FFC928' } } as const;

const NOBODY: readonly CastMember[] = [];
const nothing = () => undefined;

/** Who sits on the benches: townsfolk drawn in the player's own character art. */
const SITTERS: readonly Avatar[] = [
  { hair: 'long', hairColor: '#76564E', skin: '#F7DCC9', top: 'tee-sea', hat: null, glasses: null, extra: null },
  { hair: 'short', hairColor: '#3B2A25', skin: '#D9A47E', top: 'stripes', hat: 'cap', glasses: null, extra: null },
  { hair: 'bun', hairColor: '#B5804F', skin: '#EEC6A8', top: 'dress', hat: null, glasses: 'round', extra: null },
  { hair: 'curly', hairColor: '#3B2A25', skin: '#B07A55', top: 'tee-sage', hat: null, glasses: null, extra: 'bag' },
];
const BUTTERFLY = ['#E9A3AE', '#F0CF8E', '#B9A3D6', '#9CC3D3'];
const hashOf = (id: string) => [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** The open sea's colour, as the deepest water tile has it. */
const DEEP_SEA = '#5f8fb3';

/** How high the tall ones stand over the middle of their ground, by level. */
const HOME_TALL = [36, 44, 64, 84, 144] as const;
const TALL: Readonly<Record<string, readonly number[]>> = { house: HOME_TALL, house2: HOME_TALL, house3: HOME_TALL, house4: HOME_TALL, hall: [50, 80, 116, 124, 130] };
