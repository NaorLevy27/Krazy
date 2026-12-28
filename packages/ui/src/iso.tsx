import type { ReactNode } from 'react';
import { WorldArt } from './world';
import { hasPixelSprite, isPixelGround, PixelItem, PixelThumb } from './pixel';

/*
 * Isometric city rendering. Tiles are 64×32 diamonds. Buildings are true iso boxes: two
 * walls and a roof, with facade details drawn flat and mapped onto each wall through an
 * affine transform. Small props reuse the illustrated sprites, standing on their tile.
 */

export const TW = 64;
export const TH = 32;
const HW = TW / 2;
const HH = TH / 2;

export const isoTile = (c: number, r: number) => ({ x: (c - r) * HW, y: (c + r) * HH });

/** Inverse of isoTile: which tile a map-space point falls in. */
export function tileAt(x: number, y: number): { c: number; r: number } {
  const c = (x / HW + y / HH) / 2;
  const r = (y / HH - x / HW) / 2;
  return { c: Math.round(c), r: Math.round(r) };
}

const INK = '#76564E';
const GOLD = '#F0CF8E';
const line = { stroke: INK, strokeWidth: 1.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

const pts = (...p: [number, number][]) => p.map(([a, b]) => `${a},${b}`).join(' ');

/* ---------------- buildings ---------------- */

interface Face {
  /** Width of the face in face units (= 32·s). */
  w: number;
  h: number;
  lit?: boolean;
}

interface BuildingSpec {
  s: number;
  h: number;
  wallL: string;
  wallR: string;
  roof: string;
  roofBack: string;
  roofType: 'gable' | 'flat' | 'pyramid';
  roofH?: number;
  left?: (f: Face) => ReactNode;
  right?: (f: Face) => ReactNode;
  extra?: (p: { x: number; y: number; h: number; s: number; lit?: boolean }) => ReactNode;
}

const win = (u: number, v: number, w: number, h: number, lit?: boolean) => (
  <g key={`${u},${v}`}>
    <rect x={u} y={v} width={w} height={h} rx={1.6} fill={lit ? GOLD : '#FFFFFF'} {...line} strokeWidth={0.9} />
    <path d={`M${u + w / 2} ${v + 0.8}v${h - 1.6}`} stroke={INK} strokeWidth={0.6} opacity={0.5} />
  </g>
);

const door = (u: number, w: number, h: number, fill: string) => (
  <path d={`M${u - w / 2} 0v${-h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V0z`} fill={fill} {...line} strokeWidth={0.9} />
);

const awning = (u0: number, u1: number, v: number, a: string, b = '#FFFFFF') => {
  const n = Math.max(3, Math.round((u1 - u0) / 5));
  const step = (u1 - u0) / n;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${u0 + i * step} ${v}h${step}v4a${step / 2} ${step / 2} 0 0 1 ${-step} 0z`} fill={i % 2 ? b : a} {...line} strokeWidth={0.7} />
      ))}
    </g>
  );
};

const SPECS: Record<string, BuildingSpec> = {
  'pink-house': {
    s: 0.78, h: 28, wallL: '#F6DFE0', wallR: '#E8C8CA', roof: 'var(--city-roof, #D99DA5)', roofBack: 'var(--city-roof-back, #C2858F)', roofType: 'gable', roofH: 20,
    left: ({ w, lit }) => <>{win(4, -21, 6, 7, lit)}{win(w - 10, -21, 6, 7, lit)}{door(w / 2, 6, 11, '#D99DA5')}</>,
    right: ({ w, lit }) => win(w / 2 - 3, -20, 6, 7, lit),
  },
  cafe: {
    s: 0.84, h: 30, wallL: '#FFF8F1', wallR: '#EDE0D8', roof: 'var(--city-roof, #D99DA5)', roofBack: 'var(--city-roof-back, #C2858F)', roofType: 'flat',
    left: ({ w, lit }) => <>{awning(1, w - 1, -21, '#D99DA5')}<rect x={3} y={-14} width={12} height={10} rx={1.5} fill={lit ? GOLD : '#FFFFFF'} {...line} strokeWidth={0.9} />{door(w - 6, 6, 12, '#E9BFC2')}</>,
    right: ({ w, lit }) => <>{awning(1, w - 1, -21, '#D99DA5')}{win(w / 2 - 4, -14, 8, 8, lit)}</>,
    extra: ({ x, y, h, s }) => (
      <g transform={`translate(${x} ${y - h - 6 * s})`}>
        <path d="M0 0v-8" {...line} />
        <circle cx={0} cy={-13} r={6} fill="#FFFFFF" {...line} />
        <path d="M-3 -14h5v2.5a2.5 2.5 0 0 1-5 0z" fill="#C9A48F" stroke={INK} strokeWidth={0.7} />
      </g>
    ),
  },
  'flower-shop': {
    s: 0.8, h: 27, wallL: '#FBEEEE', wallR: '#EBD8D8', roof: '#B9CDB4', roofBack: '#9DB89A', roofType: 'gable', roofH: 16,
    left: ({ w, lit }) => <>{awning(1, w - 1, -20, '#B9CDB4')}<rect x={3} y={-13} width={11} height={9} rx={1.5} fill={lit ? GOLD : '#FFFFFF'} {...line} strokeWidth={0.9} />{door(w - 6, 6, 11, '#9DB89A')}</>,
    right: ({ w, lit }) => win(w / 2 - 3, -18, 6, 7, lit),
    extra: ({ x, y, s }) => (
      <g transform={`translate(${x - 20 * s} ${y + 4 * s})`}>
        <rect x={-3} y={-5} width={6} height={5} rx={1} fill="#C9A48F" {...line} strokeWidth={0.7} />
        <circle cx={-1.5} cy={-7} r={2} fill="#D99DA5" />
        <circle cx={1.8} cy={-7.5} r={2} fill="#F0CF8E" />
      </g>
    ),
  },
  bakery: {
    s: 0.84, h: 30, wallL: '#EFE3DD', wallR: '#DFCDC4', roof: '#C9A48F', roofBack: '#B08A76', roofType: 'gable', roofH: 18,
    left: ({ w, lit }) => <>{awning(1, w - 1, -21, '#B86E7B', '#F6DFE0')}<rect x={3} y={-14} width={12} height={10} rx={1.5} fill={lit ? GOLD : '#FFFFFF'} {...line} strokeWidth={0.9} />{door(w - 6, 6, 12, '#D99DA5')}</>,
    right: ({ w, lit }) => win(w / 2 - 3, -20, 6, 7, lit),
  },
  library: {
    s: 0.9, h: 36, wallL: '#FFF8F1', wallR: '#EDE0D8', roof: '#F6DFE0', roofBack: '#E9BFC2', roofType: 'flat',
    left: ({ w, lit }) => (
      <>
        {[5, 11, w - 11, w - 5].map((u) => <path key={u} d={`M${u} -32v26`} stroke={INK} strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />)}
        <path d={`M${w / 2 - 4} 0v-12a4 4 0 0 1 8 0v12`} fill={lit ? GOLD : '#E9BFC2'} {...line} strokeWidth={0.9} />
        <rect x={0} y={-4} width={w} height={4} fill="#EFE3DD" {...line} strokeWidth={0.7} />
      </>
    ),
    right: ({ w, lit }) => <>{win(5, -28, 6, 9, lit)}{win(w - 11, -28, 6, 9, lit)}{win(5, -15, 6, 9, lit)}{win(w - 11, -15, 6, 9, lit)}</>,
  },
  'clock-tower': {
    s: 0.48, h: 76, wallL: '#EFE3DD', wallR: '#DFCDC4', roof: 'var(--city-roof, #D99DA5)', roofBack: 'var(--city-roof-back, #C2858F)', roofType: 'pyramid', roofH: 22,
    left: ({ w, lit }) => (
      <>
        <circle cx={w / 2} cy={-64} r={5.5} fill="#FFFFFF" {...line} strokeWidth={0.9} />
        <path d={`M${w / 2} -64v-3.5M${w / 2} -64h3`} stroke={INK} strokeWidth={0.9} strokeLinecap="round" />
        {win(w / 2 - 2.5, -46, 5, 7, lit)}
        {win(w / 2 - 2.5, -30, 5, 7, lit)}
        {door(w / 2, 6, 9, '#C9A48F')}
      </>
    ),
    right: ({ w, lit }) => <>{win(w / 2 - 2.5, -46, 5, 7, lit)}{win(w / 2 - 2.5, -30, 5, 7, lit)}</>,
  },
  'hill-house': {
    s: 1.7, h: 46, wallL: '#F6DFE0', wallR: '#E8C8CA', roof: '#B86E7B', roofBack: '#9E5C68', roofType: 'gable', roofH: 34,
    left: ({ w, lit }) => (
      <>
        {win(8, -38, 9, 11, lit)}{win(w - 17, -38, 9, 11, lit)}
        {win(8, -20, 9, 11, lit)}{win(w - 17, -20, 9, 11, lit)}
        {door(w / 2, 12, 20, '#D99DA5')}
      </>
    ),
    right: ({ w, lit }) => (
      <>
        {win(10, -36, 9, 11, lit)}{win(w - 19, -36, 9, 11, lit)}
        <path d={`M${w / 2} ${-58}c-2-3.5-7.5-3-7.5 1.5 0 3.5 4 5.5 7.5 8.5 3.5-3 7.5-5 7.5-8.5 0-4.5-5.5-5-7.5-1.5z`} fill={lit ? GOLD : '#E9BFC2'} {...line} strokeWidth={0.9} />
      </>
    ),
  },
};

export const isIsoBuilding = (id: string) => id in SPECS;

function IsoBuilding({ id, x, y, lit }: { id: string; x: number; y: number; lit?: boolean }) {
  const b = SPECS[id]!;
  const s = b.s;
  const w = HW * s;
  const hh = HH * s;
  const h = b.h;
  const Bl: [number, number] = [x - w, y];
  const Bb: [number, number] = [x, y + hh];
  const Br: [number, number] = [x + w, y];
  const Pl: [number, number] = [x - w, y - h];
  const Pb: [number, number] = [x, y + hh - h];
  const Pr: [number, number] = [x + w, y - h];
  const Pt: [number, number] = [x, y - hh - h];
  const rh = b.roofH ?? 0;
  const face: Face = { w, h, lit };

  return (
    <g>
      <ellipse cx={x} cy={y + hh * 0.35} rx={w * 1.05} ry={hh * 0.9} fill={INK} opacity={0.08} />
      <polygon points={pts(Bl, Bb, Pb, Pl)} fill={b.wallL} {...line} />
      <polygon points={pts(Bb, Br, Pr, Pb)} fill={b.wallR} {...line} />
      <g transform={`matrix(1 0.5 0 1 ${x - w} ${y})`}>{b.left?.(face)}</g>
      <g transform={`matrix(1 -0.5 0 1 ${x} ${y + hh})`}>{b.right?.(face)}</g>

      {b.roofType === 'flat' && (
        <>
          <polygon points={pts(Pl, Pb, Pr, Pt)} fill={b.roof} {...line} />
          <polygon points={pts([Pl[0], Pl[1]], [Pb[0], Pb[1]], [Pb[0], Pb[1] - 3], [Pl[0], Pl[1] - 3])} fill={b.roofBack} {...line} strokeWidth={0.9} />
          <polygon points={pts([Pb[0], Pb[1]], [Pr[0], Pr[1]], [Pr[0], Pr[1] - 3], [Pb[0], Pb[1] - 3])} fill={b.roofBack} {...line} strokeWidth={0.9} />
          <polygon points={pts([Pl[0], Pl[1] - 3], [Pb[0], Pb[1] - 3], [Pr[0], Pr[1] - 3], [Pt[0], Pt[1] - 3])} fill={b.roof} {...line} />
        </>
      )}

      {b.roofType === 'gable' && (() => {
        const R1: [number, number] = [x - w / 2, y - hh / 2 - h - rh];
        const R2: [number, number] = [x + w / 2, y + hh / 2 - h - rh];
        return (
          <>
            <polygon points={pts(R1, R2, Pr, Pt)} fill={b.roofBack} {...line} />
            <polygon points={pts(Pb, Pr, R2)} fill={b.wallR} {...line} />
            <polygon points={pts(Pl, Pb, R2, R1)} fill={b.roof} {...line} />
          </>
        );
      })()}

      {b.roofType === 'pyramid' && (() => {
        const A: [number, number] = [x, y - h - rh];
        return (
          <>
            <polygon points={pts(Pl, Pb, A)} fill={b.roof} {...line} />
            <polygon points={pts(Pb, Pr, A)} fill={b.roofBack} {...line} />
          </>
        );
      })()}

      {b.extra?.({ x, y, h, s, lit })}
    </g>
  );
}

/** A sprite prop standing on its tile, scaled to sit with the iso buildings. */
function IsoSprite({ id, x, y, lit, scale = 0.5 }: { id: string; x: number; y: number; lit?: boolean; scale?: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y + 3} rx={14} ry={6} fill={INK} opacity={0.07} />
      <g transform={`translate(${x} ${y + 5}) scale(${scale})`}>
        <WorldArt id={id} lit={lit} />
      </g>
    </g>
  );
}

const SPRITE_SCALE: Record<string, number> = {
  tree: 0.55,
  lamp: 0.5,
  fountain: 0.55,
  'ice-cream': 0.55,
  greenhouse: 0.6,
  pond: 0.6,
  'flower-bed': 0.6,
  swing: 0.55,
  'tree-house': 0.5,
  'beach-house': 0.55,
  parasol: 0.55,
  boat: 0.55,
  pier: 0.6,
  lighthouse: 0.5,
  statue: 0.55,
  balloon: 0.5,
  carousel: 0.55,
  gazebo: 0.55,
  bench: 0.5,
  bush: 0.5,
  mailbox: 0.5,
  signpost: 0.5,
  picnic: 0.5,
  arcade: 0.55,
  museum: 0.55,
  observatory: 0.55,
  gumball: 0.5,
  cabinet: 0.5,
};

/** A path tile: flat stepping stones on a sandy bed, drawn on the ground. */
function IsoPath({ lit }: { lit?: boolean }) {
  const stones: [number, number, number][] = [
    [-11, -2, 6.5],
    [1, -6, 6],
    [12, -1, 6.2],
    [-3, 5, 6.4],
    [8, 7, 5],
    [-14, 6, 4.2],
    [3, -12, 4.4],
  ];
  return (
    <g>
      <polygon points={pts([0, -HH + 2], [HW - 3, 0], [0, HH - 2], [-HW + 3, 0])} fill={lit ? '#CDB9AE' : '#E9D6C6'} stroke="#D8C2B2" strokeWidth={0.8} />
      {stones.map(([sx, sy, r], i) => (
        <ellipse key={i} cx={sx} cy={sy} rx={r} ry={r * 0.52} fill={lit ? '#B6A196' : '#F7EEE7'} stroke="#CDB6A6" strokeWidth={0.8} />
      ))}
    </g>
  );
}

/** A lawn tile: soft green with a few blades. */
function IsoGrass({ lit }: { lit?: boolean }) {
  const blades: [number, number][] = [[-14, -2], [-6, -8], [4, -5], [13, 1], [-9, 6], [2, 4], [9, 8], [-2, -12], [17, -4]];
  return (
    <g>
      <polygon points={pts([0, -HH + 1.5], [HW - 2, 0], [0, HH - 1.5], [-HW + 2, 0])} fill={lit ? '#8FA88A' : '#B9D3A6'} stroke="#A5C192" strokeWidth={0.8} />
      {blades.map(([x, y], i) => (
        <path key={i} d={`M${x - 1.6} ${y + 1.5}l1.6 -4l1.6 4`} fill="none" stroke={lit ? '#6F8B6B' : '#8DB27A'} strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </g>
  );
}

/** Wildflowers in grass: red, white and yellow dots. */
function IsoFlowers({ lit }: { lit?: boolean }) {
  const dots: [number, number, string][] = [
    [-13, -1, '#E07A7A'], [-5, -7, '#FFFFFF'], [5, -4, '#E8C35A'], [13, 1, '#E07A7A'], [-8, 5, '#E8C35A'],
    [2, 4, '#E07A7A'], [9, 8, '#FFFFFF'], [-1, -12, '#E07A7A'], [16, -4, '#FFFFFF'], [-17, 4, '#FFFFFF'],
  ];
  return (
    <g>
      <IsoGrass lit={lit} />
      {dots.map(([x, y, c], i) => (
        <g key={i}>
          <path d={`M${x} ${y + 3.5}v-3`} stroke="#7FA56C" strokeWidth={0.9} />
          <circle cx={x} cy={y} r={2} fill={lit ? '#B8A3A0' : c} stroke="rgba(94,66,59,0.25)" strokeWidth={0.5} />
        </g>
      ))}
    </g>
  );
}

const GROUND: Record<string, (p: { lit?: boolean }) => JSX.Element> = { path: IsoPath, grass: IsoGrass, wildflowers: IsoFlowers };
/** Pieces drawn flat on the ground rather than standing on it. */
export const isGroundItem = (id: string) => id in GROUND;

/**
 * What an upgraded building gains, drawn around its footprint (s = 1 or 2 tiles):
 * 2 flower boxes, 3 a white fence and shrubs, 4 a flag and lanterns, 5 gold sparkles.
 */
function IsoStage({ level, s, lit }: { level: number; s: number; lit?: boolean }) {
  if (level < 2) return null;
  const w = HW * s, h = HH * s;
  const box = (x: number, y: number, k: number) => (
    <g key={`b${k}`} transform={`translate(${x} ${y})`}>
      <rect x={-6} y={-3} width={12} height={5} rx={1.5} fill="#C9A48F" stroke={INK} strokeWidth={0.7} />
      <circle cx={-3.5} cy={-4} r={2.2} fill="#E9A3AE" />
      <circle cx={0} cy={-5} r={2.2} fill="#F3D88E" />
      <circle cx={3.5} cy={-4} r={2.2} fill="#E9A3AE" />
      <path d="M-5 -2.5h10" stroke="#8FB38F" strokeWidth={1.4} />
    </g>
  );
  // A point along an edge of the footprint diamond, pulled a little toward the middle.
  const along = (a: [number, number], b: [number, number], t: number, inset = 0.86) => [(a[0] + (b[0] - a[0]) * t) * inset, (a[1] + (b[1] - a[1]) * t) * inset] as [number, number];
  const L: [number, number] = [-w, 0], B: [number, number] = [0, h], R: [number, number] = [w, 0];
  const posts = (a: [number, number], b: [number, number]) => Array.from({ length: 5 * s + 1 }, (_, i) => along(a, b, i / (5 * s), 0.9));
  return (
    <g pointerEvents="none">
      {level >= 3 && (
        <g>
          {[...posts(L, B), ...posts(B, R)].map(([x, y], i) => (
            <path key={`p${i}`} d={`M${x} ${y}v-6`} stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
          ))}
          <path d={`M${along(L, B, 0, 0.9).join(' ')}L${along(B, R, 0, 0.9).join(' ')}L${along(B, R, 1, 0.9).join(' ')}`} transform="translate(0 -4)" fill="none" stroke="#FFFFFF" strokeWidth={1.6} />
          <path d={`M${along(L, B, 0, 0.9).join(' ')}L${along(B, R, 0, 0.9).join(' ')}L${along(B, R, 1, 0.9).join(' ')}`} transform="translate(0 -4)" fill="none" stroke={INK} strokeWidth={0.5} opacity={0.4} />
          <circle cx={-w * 0.86} cy={-3} r={4.5} fill="#A9C79F" stroke={INK} strokeWidth={0.6} />
          <circle cx={w * 0.86} cy={-3} r={4.5} fill="#A9C79F" stroke={INK} strokeWidth={0.6} />
        </g>
      )}
      {[along(L, B, 0.55, 0.72), along(B, R, 0.45, 0.72)].map(([x, y], k) => box(x, y, k))}
      {level >= 4 && (
        <g transform={`translate(${w * 0.62} ${-h * 0.25})`}>
          <path d="M0 0v-46" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
          <path d="M0 -46l13 4.5-13 4.5z" fill="#D98C99" stroke={INK} strokeWidth={0.8} strokeLinejoin="round" className="iso-flag" />
          <circle cy={-47} r={1.6} fill={GOLD} stroke={INK} strokeWidth={0.6} />
        </g>
      )}
      {level >= 4 && lit && [along(L, B, 0.2, 0.9), along(B, R, 0.8, 0.9)].map(([x, y], k) => <circle key={`g${k}`} cx={x} cy={y - 8} r={7} fill={GOLD} opacity={0.35} />)}
      {level >= 5 && (
        <g className="iso-gold">
          <ellipse cx={0} cy={h * 0.15} rx={w * 0.95} ry={h * 0.95} fill="none" stroke={GOLD} strokeWidth={1.6} opacity={0.8} />
          {[[-w * 0.5, -54], [w * 0.35, -70], [-w * 0.1, -82]].map(([x, y], k) => (
            <path key={`s${k}`} d={`M${x} ${y! - 4}l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z`} fill={GOLD} className={`iso-spark is-${k}`} />
          ))}
        </g>
      )}
    </g>
  );
}

/** Draws one placed item. `x, y` is the center of its footprint in map space; `level` adds its upgrades. */
export function IsoItem({ id, x, y, flip, lit, level = 1, size = 1 }: { id: string; x: number; y: number; flip?: boolean; lit?: boolean; level?: number; size?: number }) {
  // The city is pixel art now; the vector drawings stay only for anything without a sprite.
  if (hasPixelSprite(id) || isPixelGround(id)) return <PixelItem id={id} x={x} y={y} flip={flip} lit={lit} level={level} size={size} />;
  const Ground = GROUND[id];
  if (Ground) return <g transform={`translate(${x} ${y})`}><Ground lit={lit} /></g>;
  const body = isIsoBuilding(id) ? <IsoBuilding id={id} x={0} y={0} lit={lit} /> : <IsoSprite id={id} x={0} y={0} lit={lit} scale={SPRITE_SCALE[id] ?? 0.5} />;
  return (
    <g transform={`translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}`}>
      {level >= 5 && <ellipse cx={0} cy={0} rx={HW * size * 0.8} ry={HH * size * 0.8} fill={GOLD} opacity={0.22} />}
      {body}
      <IsoStage level={level} s={size} lit={lit} />
    </g>
  );
}

/** One item on a single tile, for shop and build thumbnails. */
export function IsoThumb({ id, size = 96, lit, level }: { id: string; size?: number; lit?: boolean; level?: number }) {
  if (hasPixelSprite(id) || isPixelGround(id)) return <PixelThumb id={id} size={size} lit={lit} level={level} />;
  const big = SPECS[id]?.s && SPECS[id]!.s > 1.2;
  const vb = big ? '-70 -120 140 160' : '-40 -76 80 100';
  return (
    <svg width={size} height={size} viewBox={vb} aria-hidden="true">
      <polygon points={pts([0, -HH * (big ? 2 : 1)], [HW * (big ? 2 : 1), 0], [0, HH * (big ? 2 : 1)], [-HW * (big ? 2 : 1), 0])} fill="#F3E6DE" stroke="#EADBD4" />
      <IsoItem id={id} x={0} y={0} lit={lit} />
    </svg>
  );
}

/* ---------------- terrain ---------------- */

export type IsoTerrain = 'street' | 'square' | 'garden' | 'beach' | 'meadow' | 'forest' | 'lake' | 'market' | 'road' | 'water';

const hash = (c: number, r: number) => ((c * 73856093) ^ (r * 19349663)) >>> 0;

function tileFill(t: IsoTerrain, c: number, r: number): string {
  const alt = (c + r) % 2 === 0;
  switch (t) {
    case 'street': return alt ? '#F4E8E0' : '#F1E3DA';
    // The square takes the colour set's tint (rose by default).
    case 'square': return alt ? 'var(--city-sq-a, #F6DFE0)' : 'var(--city-sq-b, #FBEEEE)';
    case 'garden': return alt ? '#CDDCC7' : '#C6D6C0';
    case 'beach': return alt ? '#F5E9DB' : '#F2E4D4';
    case 'road': return '#E4D3C9';
    case 'water': return alt ? '#C3E2E8' : '#BCDDE4';
    case 'meadow': return alt ? '#DDE8C8' : '#D6E3C0';
    case 'forest': return alt ? '#B9CFB4' : '#B1C8AC';
    case 'lake': return alt ? '#D3E2CE' : '#CCDDC7';
    case 'market': return alt ? '#F2DDD3' : '#EBD3C8';
  }
}

/** Sea depth by distance from the shore: shallow, open, deep. */
const SEA = ['#C9E7EC', '#B4DCE5', '#A2D1DE'];

/**
 * One ground tile. For water, `shore` marks the sides that touch land (1: c+1, 2: c−1,
 * 4: r+1, 8: r−1), drawn as a line of foam, and `depth` darkens it away from the shore.
 * A beach tile with `shore` set is wet sand.
 */
export function IsoTile({ c, r, terrain, dusk, shore = 0, depth = 0 }: { c: number; r: number; terrain: IsoTerrain; dusk?: boolean; shore?: number; depth?: number }) {
  const { x, y } = isoTile(c, r);
  const h = hash(c, r);
  const T: [number, number] = [x, y - HH], R: [number, number] = [x + HW, y], B: [number, number] = [x, y + HH], L: [number, number] = [x - HW, y];
  const water = terrain === 'water';
  const fill = water ? SEA[Math.min(2, depth)]! : terrain === 'beach' && shore ? (h % 2 ? '#EEDCC4' : '#ECD8BF') : tileFill(terrain, c, r);
  // Foam a little inside each land-facing side.
  const foam = (a: [number, number], b: [number, number]) => {
    const k = 0.16;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const ix = (x - mx) * k, iy = (y - my) * k;
    return `M${a[0] + ix} ${a[1] + iy}L${b[0] + ix} ${b[1] + iy}`;
  };
  return (
    <g>
      <polygon points={pts(T, R, B, L)} fill={fill} stroke={water ? fill : '#EADBD4'} strokeWidth={0.6} />
      {water && shore > 0 && (
        <path
          className="iso-foam"
          d={[shore & 1 ? foam(R, B) : '', shore & 2 ? foam(T, L) : '', shore & 4 ? foam(B, L) : '', shore & 8 ? foam(T, R) : ''].join('')}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={2.2}
          strokeLinecap="round"
          opacity={0.85}
        />
      )}
      {terrain === 'meadow' && h % 2 === 0 && <circle cx={x + ((h >> 3) % 22) - 11} cy={y + ((h >> 6) % 10) - 5} r={1.6} fill={h % 3 ? '#F0CF8E' : '#FFFFFF'} />}
      {terrain === 'forest' && h % 4 === 0 && <path d={`M${x - 3} ${y + 2}l3 -7l3 7z`} fill="#93AF91" />}
      {terrain === 'market' && <path d={`M${x - HW / 2} ${y - HH / 2}L${x + HW / 2} ${y + HH / 2}`} stroke="#FFFFFF" strokeWidth={0.8} opacity={0.6} />}
      {terrain === 'garden' && h % 3 === 0 && <circle cx={x + ((h >> 3) % 20) - 10} cy={y + ((h >> 6) % 10) - 5} r={1.4} fill={h % 2 ? '#D99DA5' : '#FFFFFF'} opacity={0.8} />}
      {water && h % 3 !== 0 && (
        <path className="iso-wave" d={`M${x - 9 + (h % 5)} ${y + ((h >> 4) % 5) - 2}q4.5 -3 9 0t9 0`} fill="none" stroke={depth ? '#E6F4F6' : '#9FCAD3'} strokeWidth={1.1} strokeLinecap="round" opacity={0.9} style={{ animationDelay: `${-(h % 40) / 10}s` }} />
      )}
      {terrain === 'beach' && !shore && h % 5 === 0 && <circle cx={x + ((h >> 3) % 18) - 9} cy={y + ((h >> 6) % 8) - 4} r={1.2} fill="#FFFFFF" opacity={0.8} />}
      {terrain === 'road' && <path d={c === 6 ? `M${x - 5} ${y + 2.5}L${x + 5} ${y - 2.5}` : `M${x - 5} ${y - 2.5}L${x + 5} ${y + 2.5}`} stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" opacity={0.9} />}
      {dusk && terrain === 'road' && (c + r) % 4 === 0 && <circle cx={x} cy={y} r={6} fill={GOLD} opacity={0.18} />}
    </g>
  );
}

/** Front edges of a tile that sits on the island's rim, extruded down so the map reads as a slab. */
export function IsoEdge({ c, r, right, left }: { c: number; r: number; right: boolean; left: boolean }) {
  const { x, y } = isoTile(c, r);
  const depth = 12;
  return (
    <g>
      {left && <polygon points={pts([x - HW, y], [x, y + HH], [x, y + HH + depth], [x - HW, y + depth])} fill="#E4D3C9" stroke="#D8C4B8" strokeWidth={0.6} />}
      {right && <polygon points={pts([x, y + HH], [x + HW, y], [x + HW, y + depth], [x, y + HH + depth])} fill="#D8C4B8" stroke="#CDB7AA" strokeWidth={0.6} />}
    </g>
  );
}

/** @deprecated square-island slab, kept for reference. */
export function IsoSlab({ grid }: { grid: number }) {
  const depth = 14;
  const left = isoTile(0, grid - 1);
  const bottom = isoTile(grid - 1, grid - 1);
  const right = isoTile(grid - 1, 0);
  const L: [number, number] = [left.x - HW, left.y];
  const B: [number, number] = [bottom.x, bottom.y + HH];
  const R: [number, number] = [right.x + HW, right.y];
  return (
    <g>
      <polygon points={pts(L, B, [B[0], B[1] + depth], [L[0], L[1] + depth])} fill="#E4D3C9" stroke="#D8C4B8" strokeWidth={0.8} />
      <polygon points={pts(B, R, [R[0], R[1] + depth], [B[0], B[1] + depth])} fill="#D8C4B8" stroke="#CDB7AA" strokeWidth={0.8} />
    </g>
  );
}

/** Footprint highlight for selection and placement. */
export function IsoFootprint({ c, r, size, tone }: { c: number; r: number; size: number; tone: 'select' | 'ok' | 'bad' }) {
  const top = isoTile(c, r);
  const right = isoTile(c + size - 1, r);
  const bottom = isoTile(c + size - 1, r + size - 1);
  const left = isoTile(c, r + size - 1);
  const color = tone === 'bad' ? '#C2594F' : tone === 'ok' ? '#6F9A7F' : '#B86E7B';
  return (
    <polygon
      className={`k-iso-foot is-${tone}`}
      points={pts([top.x, top.y - HH], [right.x + HW, right.y], [bottom.x, bottom.y + HH], [left.x - HW, left.y])}
      fill={color}
      fillOpacity={0.18}
      stroke={color}
      strokeWidth={2}
      strokeDasharray={tone === 'select' ? '0' : '5 4'}
    />
  );
}
