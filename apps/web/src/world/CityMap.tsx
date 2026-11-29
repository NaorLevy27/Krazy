import { depthSorted, district, districtTiles, itemById, occupancy, population, terrainAt, walkersFor, type Layout } from '@krazy/economy';
import { IsoEdge, IsoFootprint, IsoItem, IsoTile, isoTile, isGroundItem, TH, tileAt, TW } from '@krazy/ui';
import type { ChatterContext } from './chatter';
import type { Avatar } from '@krazy/economy';
import { AvatarArt } from './AvatarArt';
import { useResidents, type Asking } from './Residents';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';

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

interface Props {
  layout: Layout;
  open: ReadonlySet<number>;
  /** Districts drawn on the map: the open ones and the next behind fog. */
  visible: readonly number[];
  locks: Lock[];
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
  /** The player's own character, standing on a tile. */
  me?: { c: number; r: number; avatar: Avatar; cheer: boolean; name: string } | null;
  /** The town's regulars, each by a building, with a badge when they have something for her. */
  npcs?: readonly { id: string; c: number; r: number; avatar: Avatar; emoji: string; ready: boolean }[];
  /** What residents asked for, shown over their heads. */
  asking: readonly Asking[];
  /** While building or laying paths, a tap is for the tile, never a chat with a resident. */
  editing?: boolean;
  onDrag(id: string, tile: { c: number; r: number }, phase: 'start' | 'move' | 'end'): void;
  /** The town project's building site: where its gift will stand, and how far along it is. */
  site?: { c: number; r: number; stage: 0 | 1 | 2 | 3; itemId: string } | null;
}

const MIN_K = 0.35;
const MAX_K = 2.4;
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
  { layout, open, visible, locks, selectedId, ghost, draggingId, lit, freshId, onTap, onDrag, chatter, asking, editing, levels, me, npcs, site },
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

  /** Tall buildings cover tiles behind them, so a tap on a roof checks a few tiles forward. */
  const hitAt = (c: number, r: number): string | null => {
    for (let k = 0; k <= 3; k++) {
      const id = occ.get(`${c + k},${r + k}`);
      if (id) return id;
    }
    return null;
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
    const hit = hitAt(t.c, t.r);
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
        const hit = hitAt(t.c, t.r);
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
    return all.map(({ c, r }) => {
      const t = terrainAt(c, r);
      const shore = t === 'water' ? shoreOf(c, r) : t === 'beach' && wetSand(c, r) ? 1 : 0;
      return (
      <g key={`${c},${r}`}>
        <IsoTile c={c} r={r} terrain={t} dusk={lit} shore={shore} depth={t === 'water' ? depthOf(c, r) : 0} />
        <IsoEdge c={c} r={r} left={!have.has(`${c},${r + 1}`)} right={!have.has(`${c + 1},${r}`)} />
      </g>
      );
    });
  }, [visible, lit]);

  const selected = layout.find((p) => p.id === selectedId);
  const sorted = depthSorted(layout);
  // A walker for every few residents, capped so older phones keep up.
  const people = useResidents(open, walkersFor(population(layout)), chatter, layout, asking);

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

          {visible.filter((d) => !open.has(d)).map((d) => {
            const [c0, c1, r0, r1] = bounds(d);
            const top = isoTile(c0, r0), right = isoTile(c1, r0), bottom = isoTile(c1, r1), left = isoTile(c0, r1);
            return (
              <polygon
                key={d}
                points={`${top.x},${top.y - HH} ${right.x + HW},${right.y} ${bottom.x},${bottom.y + HH} ${left.x - HW},${left.y}`}
                fill="#FBF6F2"
                fillOpacity={0.78}
              />
            );
          })}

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
                      <IsoItem id={p.itemId} x={x} y={y} flip={p.flip} lit={lit} level={levels?.get(p.id) ?? 1} size={size} />
                    </g>
                  ),
                };
              }),
            ...people.sprites,
            ...(site
              ? [
                  {
                    key: 'site',
                    depth: site.c + site.r + 0.5,
                    node: <BuildingSite key="site" site={site} lit={lit} />,
                  },
                ]
              : []),
            // Someone sits on every bench and picnic table once the town has people.
            ...(population(layout) > 0 ? sorted.filter((p) => (p.itemId === 'bench' || p.itemId === 'picnic') && p.id !== draggingId) : []).map((p) => {
              const { x, y } = centerOf(p.itemId, p.c, p.r);
              return {
                key: `sit-${p.id}`,
                depth: p.c + p.r + 0.3,
                node: (
                  <g key={`sit-${p.id}`} className="city__sitter" transform={`translate(${x + (p.flip ? 3 : -3)} ${y - 3})`} pointerEvents="none">
                    <g transform="scale(0.3)">
                      <AvatarArt a={SITTERS.at(hashOf(p.id) % SITTERS.length)!} mayor={false} sit />
                    </g>
                  </g>
                ),
              };
            }),
            ...(npcs ?? []).map((n) => {
              const { x, y } = isoTile(n.c, n.r);
              return {
                key: `npc-${n.id}`,
                depth: n.c + n.r + 0.55,
                node: (
                  <g key={`npc-${n.id}`} className="city__npc" transform={`translate(${x} ${y})`}>
                    <g transform="scale(0.38)">
                      <AvatarArt a={n.avatar} mayor={false} />
                    </g>
                    <g transform="translate(0 -32)" className={n.ready ? 'city__npc-badge is-ready' : 'city__npc-badge'}>
                      <circle r={8} fill={n.ready ? '#D98C99' : '#FFFFFF'} stroke="#FFFFFF" strokeWidth={1.4} />
                      <text y={3.6} textAnchor="middle" fontSize={n.ready ? 10 : 9} fontWeight={800} fill={n.ready ? '#FFFFFF' : '#76564E'} fontFamily="Rubik Variable, sans-serif">
                        {n.ready ? '!' : n.emoji}
                      </text>
                    </g>
                  </g>
                ),
              };
            }),
            ...(me
              ? [
                  {
                    key: 'me',
                    depth: me.c + me.r + 0.6,
                    node: (
                      <g key="me" className="city__me" transform={`translate(${isoTile(me.c, me.r).x} ${isoTile(me.c, me.r).y})`}>
                        <g transform="scale(0.42)">
                          <AvatarArt a={me.avatar} cheer={me.cheer} />
                        </g>
                        <g transform="translate(0 -36)">
                          <rect x={-(mayorTag(me.name).length * 3.1 + 9)} y={-7} width={mayorTag(me.name).length * 6.2 + 18} height={13} rx={6.5} fill="#FFF6DD" stroke="#E8B74E" strokeWidth={0.8} />
                          <text y={2.6} textAnchor="middle" fontSize={8} fontWeight={700} fill="#9A6B2E" fontFamily="Rubik Variable, sans-serif">
                            {mayorTag(me.name)}
                          </text>
                        </g>
                      </g>
                    ),
                  },
                ]
              : []),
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
                <text x={5} y={4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#5E423B" fontFamily="Rubik Variable, sans-serif">
                  {n}
                </text>
              </g>
            );
          })}

          {people.bubbles}

          {locks.map((lock) => {
            const [c0, c1, r0, r1] = bounds(lock.district);
            const p = isoTile((c0 + c1) / 2, (r0 + r1) / 2);
            const w = Math.max(140, lock.label.length * 7.4 + 44);
            return (
              <g key={lock.district} transform={`translate(${p.x} ${p.y})`} className="city__lock">
                <rect x={-w / 2} y={-18} width={w} height={36} rx={18} fill="#FFFFFF" stroke="#EADBD4" />
                <g transform={`translate(${w / 2 - 26} -9)`} fill="none" stroke="#76564E" strokeWidth={1.6} strokeLinecap="round">
                  <rect x={2} y={7} width={14} height={10} rx={3} />
                  <path d="M5.5 7V5a3.5 3.5 0 017 0v2" />
                </g>
                <text x={-12} y={5} textAnchor="middle" direction="rtl" fontSize={12.5} fontWeight={500} fill="#76564E" fontFamily="Rubik Variable, sans-serif">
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

/** Her tag on the map: she is the mayor. */
const mayorTag = (name: string) => (name.trim() ? `👑 ראש העיר ${name.trim()}` : '👑 ראש העיר');

/** Who sits on the benches: townsfolk drawn in the player's own character art. */
const SITTERS: readonly Avatar[] = [
  { hair: 'long', hairColor: '#76564E', skin: '#F7DCC9', top: 'tee-sea', hat: null, glasses: null, extra: null },
  { hair: 'short', hairColor: '#3B2A25', skin: '#D9A47E', top: 'stripes', hat: 'cap', glasses: null, extra: null },
  { hair: 'bun', hairColor: '#B5804F', skin: '#EEC6A8', top: 'dress', hat: null, glasses: 'round', extra: null },
  { hair: 'curly', hairColor: '#3B2A25', skin: '#B07A55', top: 'tee-sage', hat: null, glasses: null, extra: 'bag' },
];
const BUTTERFLY = ['#E9A3AE', '#F0CF8E', '#B9A3D6', '#9CC3D3'];
const hashOf = (id: string) => [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

/**
 * A building site in four stages: a fenced plot with a sign, then scaffolding, then the
 * building half up behind it, then the finished building with a sparkle, waiting to open.
 */
function BuildingSite({ site, lit }: { site: { c: number; r: number; stage: 0 | 1 | 2 | 3; itemId: string }; lit: boolean }) {
  const { x, y } = isoTile(site.c, site.r);
  const hw = 25, hh = 12.5;
  const wood = '#C9A48F', ink = '#5E423B';
  const rail = (dy: number) => `M${-hw} ${dy}L0 ${-hh + dy}L${hw} ${dy}`;
  const front = (dy: number) => `M${-hw} ${dy}L0 ${hh + dy}L${hw} ${dy}`;
  return (
    <g className={`city__site is-stage-${site.stage}`} transform={`translate(${x} ${y})`} pointerEvents="none">
      <polygon points={`0,${-hh} ${hw},0 0,${hh} ${-hw},0`} fill="#E8D9C9" opacity={0.9} />
      {/* back fence */}
      <path d={rail(-6)} fill="none" stroke={wood} strokeWidth={1.6} />
      {site.stage >= 2 && (
        <g opacity={site.stage === 3 ? 1 : 0.55}>
          <IsoItem id={site.itemId} x={0} y={0} lit={lit} />
        </g>
      )}
      {site.stage >= 1 && site.stage < 3 && (
        <g stroke={ink} strokeWidth={1.1} strokeLinecap="round" opacity={0.85}>
          <path d="M-13 2V-40M13 2V-40M-13 -14H13M-13 -28H13M-13 -14L13 -28M-13 -40H13" fill="none" />
          <rect x={-15} y={-31} width={30} height={3} fill={wood} stroke="none" />
        </g>
      )}
      {/* front fence, posts at the corners */}
      <path d={front(-6)} fill="none" stroke={wood} strokeWidth={1.6} />
      <path d={front(-2)} fill="none" stroke={wood} strokeWidth={1.2} />
      {[[-hw, 0], [0, hh], [hw, 0], [0, -hh]].map(([px, py]) => (
        <path key={`${px},${py}`} d={`M${px} ${py!}v-9`} stroke={ink} strokeWidth={1.4} strokeLinecap="round" />
      ))}
      {/* the sign */}
      <path d={`M${hw - 6} 4v-20`} stroke={ink} strokeWidth={1.3} />
      <rect x={hw - 18} y={-27} width={24} height={12} rx={2.5} fill={site.stage === 3 ? '#9DBE9A' : '#F0CF8E'} stroke={ink} strokeWidth={0.9} />
      <text x={hw - 6} y={-18.2} textAnchor="middle" fontSize={8} fontWeight={800} fill={ink} fontFamily="Rubik Variable, sans-serif">
        {site.stage === 3 ? '✓' : `${site.stage + 1}/3`}
      </text>
      {site.stage === 3 && (
        <g className="city__site-spark" fill="#F0CF8E">
          <circle cx={-16} cy={-30} r={2} />
          <circle cx={14} cy={-40} r={1.6} />
          <circle cx={4} cy={-52} r={2.2} />
        </g>
      )}
    </g>
  );
}
