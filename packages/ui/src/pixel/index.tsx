import { painted, SCALE } from './paint';
import { GROUND_SIZE, groundPiece, site, SPRITES, upgrade } from './sprites';
import { tile, TILE_SIZE, type Terrain, type Tint } from './terrain';
import { person, PERSON, type Look } from './person';
import { portrait, PORTRAIT, type PortraitPose, type Stride } from './portrait';
import { Painter } from './paint';
export * from './arcade';
export * from './cabin';
import { room, ROOM } from './room';
import { sign, SIGN, wall, WALL, WORKS, type SignId } from './works';
export type { SignId } from './works';
export type { Look as PixelLook, Piece as PixelPiece } from './person';

export { C as PIXEL_PALETTE } from './paint';
export type { Terrain as PixelTerrain } from './terrain';

/*
 * The city in pixels, as SVG <image>s placed on the iso grid. One art pixel is 2 map units
 * (a 32×16 tile fills the 64×32 diamond), and every image is drawn crisp, never smoothed.
 */

const U = 2;
const crisp = { imageRendering: 'pixelated' as const };

const hash = (c: number, r: number) => ((c * 73856093) ^ (r * 19349663)) >>> 0;

export const hasPixelSprite = (id: string) => id in SPRITES || id === 'wall';
export const isPixelGround = (id: string) => id === 'path' || id === 'grass' || id === 'wildflowers';

function Img({ href, x, y, w, h, className }: { href: string; x: number; y: number; w: number; h: number; className?: string }) {
  if (!href) return null;
  return <image href={href} x={x} y={y} width={w * U} height={h * U} style={crisp} className={className} preserveAspectRatio="none" />;
}

/** The colour set's square tint, read once per change from the page's CSS variables. */
let tintCache: { key: string; tint: Tint } | null = null;
function currentTint(): Tint {
  if (typeof document === 'undefined') return { a: '#f6dfe0', b: '#fbeeee' };
  const cs = getComputedStyle(document.documentElement);
  const a = cs.getPropertyValue('--city-sq-a').trim() || '#f6dfe0';
  const b = cs.getPropertyValue('--city-sq-b').trim() || '#fbeeee';
  const key = a + b;
  if (tintCache?.key !== key) tintCache = { key, tint: { a, b } };
  return tintCache.tint;
}

export function PixelTile({ c, r, terrain, shore = 0, depth = 0, left, right }: { c: number; r: number; terrain: Terrain; shore?: number; depth?: number; left: boolean; right: boolean }) {
  const x = (c - r) * 32, y = (c + r) * 16;
  const variant = hash(c, r) % (terrain === 'water' ? 3 : 4);
  const along = c % 7 === 6 ? 'r' : 'c';
  const tint = terrain === 'square' ? currentTint() : { a: '', b: '' };
  const key = `t:${terrain}:${variant}:${shore}:${depth}:${left ? 1 : 0}${right ? 1 : 0}:${terrain === 'road' ? along : ''}:${tint.a}${tint.b}`;
  const href = painted(key, TILE_SIZE.w, TILE_SIZE.h, (p) => tile(p, { terrain, variant, shore, depth, left, right, along, tint }));
  return <Img href={href} x={x - TILE_SIZE.cx * U} y={y - TILE_SIZE.cy * U} w={TILE_SIZE.w} h={TILE_SIZE.h} />;
}

/** A thing in the city at map point (x, y), the middle of its footprint. */
export function PixelItem({ id, x, y, flip, lit = false, level = 1, size = 1 }: { id: string; x: number; y: number; flip?: boolean; lit?: boolean; level?: number; size?: number }) {
  if (isPixelGround(id)) {
    const href = painted(`g:${id}`, GROUND_SIZE.w, GROUND_SIZE.h, (p) => groundPiece(p, id, id.length * 31));
    return <Img href={href} x={x - GROUND_SIZE.cx * U} y={y - GROUND_SIZE.cy * U} w={GROUND_SIZE.w} h={GROUND_SIZE.h} />;
  }
  const s = SPRITES[id];
  if (!s) return null;
  const works = id in WORKS;
  const href = painted(`s:${id}:${lit ? 1 : 0}${works ? `:${level}` : ''}`, s.w, s.h, (p) => s.draw(p, lit, level));
  const extra = level >= 2 && !works ? painted(`u:${id}:${level}:${lit ? 1 : 0}`, s.w, s.h, (p) => upgrade(p, level, s, size, lit)) : '';
  return (
    <g transform={`translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}`}>
      <Img href={href} x={-s.cx * U} y={-s.cy * U} w={s.w} h={s.h} />
      {extra && <Img href={extra} x={-s.cx * U} y={-s.cy * U} w={s.w} h={s.h} className="px-upgrade" />}
    </g>
  );
}

/** The main project's site at (x, y): stages 0–2 are the site, 3 the building itself, ready. */
export function PixelSite({ x, y, stage, itemId, lit = false }: { x: number; y: number; stage: number; itemId: string; lit?: boolean }) {
  if (stage >= 3) {
    const sparkle = painted('site:spark', 40, 72, (p) => {
      for (const [sx, sy] of [[12, 22], [28, 16], [20, 8]] as const) { p.px(sx, sy, '#fbe9a2'); p.px(sx - 1, sy, '#fff3c2'); p.px(sx + 1, sy, '#fff3c2'); p.px(sx, sy - 1, '#fff3c2'); p.px(sx, sy + 1, '#fff3c2'); }
    });
    return (
      <g transform={`translate(${x} ${y})`}>
        <PixelItem id={itemId} x={0} y={0} lit={lit} />
        <Img href={sparkle} x={-40} y={-120} w={40} h={72} className="px-spark" />
      </g>
    );
  }
  const href = painted(`site:${stage}`, 40, 72, (p) => site(p, stage));
  return <Img href={href} x={x - 40} y={y - 120} w={40} h={72} />;
}

/** A wall on one tile, joined to its neighbours. */
export function PixelWall({ x, y, mask, level }: { x: number; y: number; mask: number; level: number }) {
  const href = painted(`wall:${mask}:${level}`, WALL.w, WALL.h, (p) => wall(p, mask, level));
  return <Img href={href} x={x - WALL.cx * U} y={y - WALL.cy * U} w={WALL.w} h={WALL.h} />;
}

/** One thing on its own tile, for the shop and the sheets. */
export function PixelThumb({ id, size = 96, lit, level = 1 }: { id: string; size?: number; lit?: boolean; level?: number }) {
  const s = SPRITES[id];
  const big = !!s && s.w > 40;
  const tall = !!s && s.h > 72 && s.h < 120;
  // A home is a cottage or a tower: framed by how high this one stands.
  const home = !!s && !big && s.h >= 120;
  // Frame the sprite's own box, with its ground tile under it.
  const vb = id === 'wall' ? '-36 -40 72 62' : isPixelGround(id) ? '-36 -24 72 48' : big ? '-78 -178 156 212' : home && level >= 4 ? (level === 4 ? '-54 -110 108 130' : '-96 -210 192 234') : home ? '-38 -84 76 100' : tall ? '-46 -140 92 160' : '-38 -84 76 100';
  const ground = painted(`thumb:ground:${big ? 2 : 1}`, big ? 64 : 32, big ? 32 : 16, (p) => p.diamond(0, 0, '#efe0cd', big ? 32 : 16));
  return (
    <svg width={size} height={size} viewBox={vb} aria-hidden="true">
      <Img href={ground} x={big ? -64 : -32} y={big ? -32 : -16} w={big ? 64 : 32} h={big ? 32 : 16} />
      {id === 'wall' ? <PixelWall x={0} y={0} mask={3} level={level} /> : <PixelItem id={id} x={0} y={0} lit={lit} level={level} size={big ? 2 : 1} />}
    </svg>
  );
}

/** A person standing at (0, 0), their feet there. Walking swaps two frames in CSS. */
export function PixelPerson({ look, pose = 'stand' }: { look: Look; pose?: 'stand' | 'walk' | 'sit' | 'cheer' }) {
  const key = `p:${JSON.stringify([look.skin, look.hair, look.style, look.top, look.cut, look.bottom?.c, look.shoes?.c, look.hatArt, look.glassesArt, look.glasses, look.mayor])}`;
  const at = (q: 'stand' | 'walk' | 'sit' | 'cheer') => painted(`${key}:${q}`, PERSON.w, PERSON.h, (p) => person(p, look, q));
  const x = -(PERSON.cx + 0.5) * U, y = -(PERSON.cy + 1) * U;
  if (pose === 'walk')
    return (
      <g className="px-walk">
        <Img href={at('stand')} x={x} y={y} w={PERSON.w} h={PERSON.h} className="px-walk__a" />
        <Img href={at('walk')} x={x} y={y} w={PERSON.w} h={PERSON.h} className="px-walk__b" />
      </g>
    );
  return <Img href={at(pose)} x={x} y={y} w={PERSON.w} h={PERSON.h} />;
}

const lookKey = (l: Look) => JSON.stringify([l.skin, l.hair, l.style, l.top, l.cut, l.eyes, l.eyeColor, l.mouth, l.face, l.beard, l.topArt, l.bottom, l.shoes, l.hatArt, l.glassesArt, l.extraArt, l.pet, l.aura, l.mayor]);

/**
 * The character up close, feet at (0, 0), `unit` map units per art pixel. `wave` swaps two
 * frames of a raised hand.
 */
export function PixelPortrait({ look, pose = 'stand', wave = false, unit = 1.9 }: { look: Look; pose?: 'stand' | 'sit' | 'cheer'; wave?: boolean; unit?: number }) {
  const sit = pose === 'sit';
  const at = (q: PortraitPose) => painted(`pt:${lookKey(look)}:${q}:${sit ? 's' : ''}`, PORTRAIT.w, PORTRAIT.h, (p) => portrait(p, look, q, sit));
  const w = PORTRAIT.w * unit, h = PORTRAIT.h * unit;
  const img = (href: string, className?: string) => <image href={href} x={-(PORTRAIT.cx * unit)} y={-h} width={w} height={h} style={crisp} className={className} preserveAspectRatio="none" />;
  if (wave && pose !== 'cheer')
    return (
      <g>
        {img(at('wave-a'), 'px-wave__a')}
        {img(at('wave-b'), 'px-wave__b')}
      </g>
    );
  return img(at(pose === 'cheer' ? 'cheer' : 'stand'));
}

/** Her room in pixels, drawn at (x, y) top-left, two map units per art pixel. */
export function PixelRoom({ x, y, wall, has, trophies, plush }: { x: number; y: number; wall: string; has: ReadonlySet<string>; trophies: number; plush: number }) {
  const key = `room:${wall}:${[...has].sort().join(',')}:${trophies}:${plush}`;
  const href = painted(key, ROOM.w, ROOM.h, (p) => room(p, { wall, has, trophies, plush }));
  return <Img href={href} x={x} y={y} w={ROOM.w} h={ROOM.h} />;
}

/** A floor point of the room in art pixels (a along the right wall, b along the left). */
export const roomFloor = (a: number, b: number): [number, number] => [80 + 70 * a - 70 * b, 50 + 35 * a + 35 * b];

/**
 * The daily wheel in pixels, centred on (0, 0) with radius `r` map units: slices in `fills`,
 * the first starting at the top and going clockwise, gold pegs between them, a hub.
 */
export function PixelWheel({ r, fills }: { r: number; fills: readonly string[] }) {
  const R = 46, n = fills.length, size = R * 2 + 6, c = R + 3;
  const href = painted(`wheel:${fills.join('')}`, size, size, (p) => {
    for (let y = -R - 2; y <= R + 2; y++)
      for (let x = -R - 2; x <= R + 2; x++) {
        const d = Math.hypot(x + 0.5, y + 0.5);
        if (d > R + 2) continue;
        if (d > R) { p.px(c + x, c + y, '#76564e'); continue; }
        const ang = (Math.atan2(x + 0.5, -(y + 0.5)) * 180) / Math.PI;
        const k = Math.floor(((ang + 360) % 360) / (360 / n));
        const edge = Math.abs((((ang + 360) % 360) % (360 / n))) < (60 / Math.max(d, 1));
        p.px(c + x, c + y, d < 13 ? (d > 11.5 ? '#76564e' : '#ffffff') : edge ? '#ffffff' : fills[k]!);
      }
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      const x = Math.round(c + Math.sin(a) * (R - 2)), y = Math.round(c - Math.cos(a) * (R - 2));
      p.rect(x - 1, y - 1, 3, 3, '#76564e'); p.px(x, y, '#f0cf8e');
    }
  });
  const u = r / R;
  return <image href={href} x={-c * u} y={-c * u} width={size * u} height={size * u} style={crisp} preserveAspectRatio="none" />;
}

/** A small pixel sign: wood, stone, a worker, a clock. Inside an <svg>, or alone with `PixelSign`. */
export function PixelSignAt({ id, x, y, size = 16 }: { id: SignId; x: number; y: number; size?: number }) {
  const href = painted(`sign:${id}`, SIGN, SIGN, (p) => sign(p, id));
  return href ? <image href={href} x={x} y={y} width={size} height={size} style={crisp} preserveAspectRatio="none" /> : null;
}
export function PixelSign({ id, size = 18 }: { id: SignId; size?: number }) {
  return (
    <svg className="px-sign" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <PixelSignAt id={id} x={0} y={0} />
    </svg>
  );
}

export const PIXEL_SCALE = SCALE;

const walkers = new Map<string, HTMLCanvasElement>();
export const WALKER = { w: PORTRAIT.w, h: PORTRAIT.h, cx: PORTRAIT.cx } as const;
/** The character for walking about, one art pixel to a canvas pixel. Feet on the last row, at `WALKER.cx`. */
export function walker(look: Look, stride: Stride = {}, cheer = false): HTMLCanvasElement {
  const key = `${lookKey(look)}:${stride.look ?? ''}${stride.foot ?? 0}${cheer ? 'c' : ''}`, had = walkers.get(key);
  if (had) return had;
  const big = document.createElement('canvas');
  big.width = PORTRAIT.w * SCALE;
  big.height = PORTRAIT.h * SCALE;
  portrait(new Painter(big.getContext('2d')!), look, cheer ? 'cheer' : 'stand', false, stride);
  const el = document.createElement('canvas');
  el.width = PORTRAIT.w;
  el.height = PORTRAIT.h;
  const g = el.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(big, 0, 0, el.width, el.height);
  walkers.set(key, el);
  return el;
}
export * from './bits';
export * from './statues';
