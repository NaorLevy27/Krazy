import { C, type Painter } from './paint';
import type { Look, Piece } from './person';

/*
 * The character up close: 32 rows from the crown of the head to the shoes, with headroom for
 * hats and room at the sides for wings and a companion. Every piece is a shape and its
 * colours, so a wardrobe can grow without new drawing code. The feet stand on the last row.
 */

export const PORTRAIT = { w: 44, h: 42, cx: 20, head: 10 };

export type PortraitPose = 'stand' | 'cheer' | 'wave-a' | 'wave-b';

export const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
};

const INK = '#3a2a2e';
const RAINBOW = ['#e0405e', '#ff8a3d', '#ffc928', '#6cc04a', '#3f86e8', '#8a5be0'];

interface Pen {
  px(x: number, y: number, c: string): void;
  rect(x: number, y: number, w: number, h: number, c: string): void;
}

/** Rows of characters: each letter a colour, a dot nothing. */
function stamp(p: Pen, x: number, y: number, rows: readonly string[], key: Readonly<Record<string, string>>) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => key[ch] && p.px(x + i, y + j, key[ch]!)));
}

/** For walking about: which way it looks, and which foot is up. */
export interface Stride {
  readonly look?: 'back' | 'left' | 'right';
  readonly foot?: 0 | 1 | 2;
}
export function portrait(base: Painter, o: Look, pose: PortraitPose, sit = false, { look, foot = 0 }: Stride = {}) {
  const oy = PORTRAIT.head;
  const p: Pen = { px: (x, y, c) => base.px(x, y + oy, c), rect: (x, y, w, h, c) => base.rect(x, y + oy, w, h, c) };
  const skin = o.skin, skinD = shade(skin, 0.86), skinL = shade(skin, 1.05);
  const top: Piece = o.topArt ?? { s: o.cut ?? 'tee', c: o.top };
  const tc = top.c ?? o.top, tD = shade(tc, 0.8), tL = shade(tc, 1.12), t2 = top.d ?? '#ffffff';
  const bot: Piece = o.bottom ?? { s: 'long', c: '#76564e' };
  const shoes: Piece = o.shoes ?? { s: 'boots', c: INK };
  const x = o.extraArt;

  if (o.aura) aura(p, o.aura);
  if (x) behind(p, x);
  hairBack(p, o);

  if (!foot) {
    legs(p, bot, skin, skinD, sit, top.s);
    feet(p, shoes, sit);
  } else {
    // The half with the raised foot is drawn two rows higher, under the body's edge.
    const half = (left: boolean): Pen => {
      const up = left === (foot === 1) ? 2 : 0;
      return { px: (x, y, c) => x < 20 === left && p.px(x, y - up, c), rect: (x, y, w, h, c) => { const x0 = left ? x : Math.max(x, 20), x1 = left ? Math.min(x + w, 20) : x + w; if (x1 > x0) p.rect(x0, y - up, x1 - x0, h, c); } };
    };
    for (const left of [true, false]) legs(half(left), bot, skin, skinD, sit, top.s), feet(half(left), shoes, sit);
  }

  // Arms, under the body's edge.
  const bare = top.s === 'tee' || top.s === 'dress' || top.s === 'overalls';
  const sleeveC = top.s === 'overalls' ? t2 : tc;
  const arm = (ax: number, right: boolean) => {
    const c = right ? shade(sleeveC, 0.8) : sleeveC, s = right ? skinD : skin;
    p.rect(ax, 14, 2, 8, c);
    p.rect(ax, 22, 2, 2, s);
    if (bare) p.rect(ax, 17, 2, 6, s);
    if (top.m === 'stripes') for (const y of [16, 19]) p.rect(ax, y, 2, 1, right ? shade(t2, 0.8) : t2);
    if (top.s === 'armor') { p.rect(ax, 14, 2, 3, shade(tc, 1.1)); p.rect(ax, 18, 2, 1, tD); }
  };
  const raised = (ax: number, right: boolean, lean = 0) => {
    const c = right ? shade(sleeveC, 0.8) : sleeveC, s = right ? skinD : skin;
    p.rect(ax, 13, 2, 2, c);
    p.rect(ax + lean, 8, 2, 5, bare ? s : c);
    p.rect(ax + lean, 6, 2, 2, s);
  };
  if (pose === 'cheer') { raised(11, false); raised(27, true); }
  else if (pose === 'stand') { arm(13, false); arm(25, true); }
  else { arm(13, false); raised(27, true, pose === 'wave-b' ? 2 : 0); }

  body(p, top, tc, tD, tL, t2, skin, skinD);
  if (x && look !== 'back') front(p, x);
  if (o.mayor) sash(p);

  head(p, o, skin, skinD, skinL, pose, look);
  hairFront(p, o);
  if (look === 'back' && o.style !== 'bald') { p.rect(13, 3, 14, 9, o.hair); p.rect(14, 12, 12, 1, o.hair); p.rect(25, 3, 2, 9, shade(o.hair, 0.75)); p.rect(16, 5, 1, 6, shade(o.hair, 0.85)); p.rect(21, 4, 1, 7, shade(o.hair, 0.85)); }
  if (o.glassesArt && look !== 'back') glasses(look ? turned(p, look) : p, o.glassesArt);
  if (o.hatArt) hat(p, o.hatArt);
  if (x?.s === 'flower') { for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]] as const) p.rect(12 + dx * 2, 3 + dy * 2, 2, 2, x.c!); p.rect(12, 3, 2, 2, x.d ?? C.pink2); }
  if (o.pet) pet(p, o.pet);
}

/* ---------------- body ---------------- */

function body(p: Pen, t: Piece, c: string, d: string, l: string, c2: string, skin: string, skinD: string) {
  const s = t.s;
  if (s === 'overalls') {
    p.rect(15, 14, 10, 9, c2); p.rect(24, 14, 1, 9, shade(c2, 0.8));
    p.rect(16, 17, 8, 6, c); p.rect(23, 17, 1, 6, d); p.rect(16, 14, 2, 3, c); p.rect(22, 14, 2, 3, c);
    p.px(17, 17, C.yel1); p.px(22, 17, C.yel1); p.rect(18, 19, 4, 1, d);
    p.rect(19, 14, 2, 1, skin);
    return;
  }
  p.rect(15, 14, 10, 9, c);
  p.rect(24, 14, 1, 9, d);
  p.rect(15, 14, 3, 1, l);
  p.rect(15, 22, 10, 1, d);
  if (s === 'dress') {
    p.rect(14, 21, 12, 2, c); p.rect(13, 23, 14, 3, c); p.rect(25, 21, 1, 2, d); p.rect(26, 23, 1, 3, d); p.rect(13, 25, 14, 1, d); p.rect(15, 20, 10, 1, d);
  }
  if (s === 'robe') {
    p.rect(14, 22, 12, 7, c); p.rect(25, 22, 1, 7, d); p.rect(14, 28, 12, 1, c2);
    for (let i = 0; i < 5; i++) { p.px(17 + i, 14 + i, c2); p.px(22 - i, 14 + i, c2); }
    p.rect(15, 19, 10, 2, c2); p.rect(24, 19, 1, 2, shade(c2, 0.8));
  }
  if (s === 'hoodie') {
    p.rect(15, 13, 10, 2, d); p.px(18, 15, '#ffffff'); p.px(18, 16, '#ffffff'); p.px(21, 15, '#ffffff'); p.px(21, 16, '#ffffff');
    p.rect(17, 19, 6, 3, d); p.rect(18, 19, 4, 1, c);
  }
  if (s === 'jacket') {
    p.rect(18, 14, 4, 9, c2); p.rect(17, 14, 1, 4, d); p.rect(22, 14, 1, 4, d); p.px(17, 20, C.yel1); p.px(22, 20, C.yel1); p.rect(15, 18, 2, 1, d); p.rect(23, 18, 1, 1, d);
  }
  if (s === 'suit') {
    p.rect(18, 14, 4, 5, '#ffffff'); p.rect(19, 14, 2, 6, c2); p.px(18, 18, c); p.px(21, 18, c); p.rect(17, 14, 1, 4, l); p.rect(22, 14, 1, 4, d); p.px(19, 21, C.yel1);
  }
  if (s === 'armor') {
    p.rect(14, 13, 12, 3, l); p.rect(25, 13, 1, 3, d); p.rect(18, 16, 4, 4, c2); p.rect(19, 17, 2, 2, '#ffffff'); p.rect(15, 21, 10, 1, d); p.px(16, 18, d); p.px(23, 18, d);
  }
  // The neck.
  if (s === 'tee' || s === 'long' || s === 'dress') { p.rect(18, 14, 4, 1, skin); p.px(21, 14, skinD); p.rect(19, 15, 2, 1, skin); }
  // What is on it.
  if (t.m === 'stripes') for (const y of [16, 19, 22]) p.rect(15, y, 10, 1, c2);
  if (t.m === 'plaid') { for (const y of [16, 19]) p.rect(15, y, 10, 1, c2); for (const x of [17, 20, 23]) p.rect(x, 15, 1, 8, c2); }
  if (t.m === 'dots') for (const [x, y] of s === 'robe' ? [[16, 24], [20, 26], [23, 23], [18, 17], [22, 27]] as const : [[16, 17], [20, 18], [23, 16], [15, 24], [19, 23], [23, 24], [17, 21]] as const) p.px(x, y, c2);
  if (t.m === 'heart') stamp(p, 17, 17, ['.x.x.', 'xxxxx', '.xxx.', '..x..'], { x: c2 });
  if (t.m === 'star') stamp(p, 17, 16, ['..x..', 'xxxxx', '.xxx.', '.x.x.'], { x: c2 });
  if (t.m === 'number') stamp(p, 17, 16, ['x.xxx', 'x.x.x', 'x.x.x', 'x.x.x', 'x.xxx'], { x: c2 });
  if (t.m === 'rainbow') RAINBOW.forEach((r, i) => p.rect(15, 14 + i + (i > 4 ? 0 : 0), 10, 1, r));
}

function legs(p: Pen, b: Piece, skin: string, skinD: string, sit: boolean, cut: string) {
  const c = b.c ?? '#76564e', d = shade(c, 0.82);
  const n = sit ? 5 : 7;
  const bareLegs = cut === 'dress' || b.s === 'skirt' || b.s === 'shorts';
  p.rect(16, 23, 3, n, bareLegs ? skin : c);
  p.rect(21, 23, 3, n, bareLegs ? skinD : d);
  if (cut === 'dress' || cut === 'robe') return;
  p.rect(16, 22, 8, 2, c);
  if (b.s === 'shorts') { p.rect(15, 23, 4, 3, c); p.rect(21, 23, 4, 3, d); }
  if (b.s === 'skirt') { p.rect(15, 23, 10, 1, c); p.rect(14, 24, 12, 3, c); p.rect(25, 24, 1, 3, d); p.rect(14, 26, 12, 1, b.d ?? d); if (b.d) for (const x of [16, 19, 22]) p.rect(x, 24, 1, 3, b.d); }
  if (b.s === 'cargo') { p.rect(15, 25, 2, 2, d); p.rect(23, 25, 2, 2, shade(c, 0.7)); }
  if (b.s === 'long' && b.d) { p.rect(16, 23, 1, n, b.d); p.rect(23, 23, 1, n, b.d); }
}

function feet(p: Pen, s: Piece, sit: boolean) {
  const y = sit ? 28 : 30;
  const c = s.c ?? INK, d = shade(c, 0.78), c2 = s.d ?? '#ffffff';
  const both = (f: (x: number, r: boolean) => void) => { f(15, false); f(21, true); };
  if (s.s === 'sandals') return both((x) => { p.rect(x, y + 1, 4, 1, c); p.px(x + 1, y, c); });
  if (s.s === 'boots') return both((x, r) => { p.rect(x + (r ? 0 : 1), y - 2, 3, 2, c); p.rect(x, y, 4, 2, c); p.rect(x, y + 1, 4, 1, d); });
  both((x) => {
    p.rect(x, y, 4, 1, c); p.rect(x, y + 1, 4, 1, c2); p.px(x + 1, y, c2);
    if (s.m === 'glow') { p.px(x - 1, y + 1, c2); p.px(x + 4, y + 1, c2); }
    if (s.s === 'rollers') { p.rect(x, y - 2, 4, 2, c); p.rect(x, y + 1, 4, 1, INK); p.px(x, y + 1, c2); p.px(x + 3, y + 1, c2); }
    if (s.s === 'winged') { p.rect(x, y - 1, 4, 1, c); }
  });
  if (s.s === 'winged') { stamp(p, 11, y - 3, ['x..', 'xx.', '.xx', '..x'], { x: c2 }); stamp(p, 26, y - 3, ['..x', '.xx', 'xx.', 'x..'], { x: c2 }); }
}

function sash(p: Pen) {
  for (let i = 0; i < 9; i++) { p.px(15 + i, 14 + i, C.yel1); p.px(16 + i, 14 + i, C.yel0); }
  p.rect(22, 20, 2, 2, C.yel1); p.px(22, 20, C.pink2);
}

/* ---------------- head ---------------- */

/** The features move toward the side one looks at. */
const turned = (p: Pen, look: 'left' | 'right'): Pen => {
  const d = look === 'left' ? -2 : 2;
  return { px: (x, y, c) => p.px(x + d, y, c), rect: (x, y, w, h, c) => p.rect(x + d, y, w, h, c) };
};

function head(p: Pen, o: Look, skin: string, skinD: string, skinL: string, pose: PortraitPose, look?: Stride['look']) {
  p.rect(14, 2, 12, 12, skin); p.rect(13, 3, 14, 10, skin);
  p.rect(26, 3, 1, 10, skinD); p.rect(14, 13, 12, 1, skinD); p.rect(25, 12, 1, 1, skinD);
  p.rect(12, 7, 1, 3, skin); p.rect(27, 7, 1, 3, skinD);
  p.rect(14, 4, 2, 1, skinL);
  if (look === 'back') return;
  if (look) p = turned(p, look);
  const e = o.eyeColor ?? INK, w = '#ffffff';
  const eye = (x: number, right: boolean) => {
    switch (o.eyes) {
      case 'big': p.rect(x - 1, 6, 4, 4, w); p.rect(x, 7, 2, 3, e); p.px(x, 7, w); p.rect(x - 1, 5, 4, 1, INK); break;
      case 'lash': p.rect(x, 7, 2, 3, e); p.px(x, 7, w); p.rect(x - 1, 6, 4, 1, INK); p.px(right ? x + 3 : x - 2, 5, INK); break;
      case 'happy': p.px(x - 1, 9, INK); p.rect(x, 8, 2, 1, INK); p.px(x + 2, 9, INK); break;
      case 'sleepy': p.rect(x - 1, 8, 4, 1, INK); p.rect(x, 9, 2, 1, e); break;
      case 'sharp': p.rect(x, 7, 2, 2, e); p.px(right ? x + 2 : x - 1, 6, INK); p.rect(x, 6, 2, 1, INK); p.px(right ? x - 1 : x + 2, 7, INK); break;
      case 'wink': if (right) { p.px(x - 1, 9, INK); p.rect(x, 8, 2, 1, INK); p.px(x + 2, 9, INK); } else { p.rect(x, 7, 2, 3, e); p.px(x, 7, w); } break;
      case 'dots': p.rect(x, 8, 1, 2, INK); break;
      default: p.rect(x, 7, 2, 3, e); p.px(x, 7, w);
    }
  };
  eye(16, false); eye(22, true);
  p.px(20, 10, skinD);
  const f = o.face ?? 'blush';
  if (f === 'blush') { p.rect(14, 10, 2, 1, C.pink1); p.rect(24, 10, 2, 1, C.pink1); }
  if (f === 'freckles') for (const [x, y] of [[14, 10], [16, 11], [15, 11], [24, 10], [23, 11], [25, 11]] as const) p.px(x, y, shade(skinD, 0.8));
  if (f === 'mole') p.px(23, 12, '#5a3926');
  if (f === 'stars') { p.px(15, 10, C.yel1); p.px(14, 11, C.yel1); p.px(24, 10, C.yel1); p.px(25, 11, C.yel1); }
  if (f === 'paint') { p.rect(14, 10, 2, 1, '#d23f4f'); p.rect(14, 11, 2, 1, '#ffffff'); p.rect(24, 10, 2, 1, '#d23f4f'); p.rect(24, 11, 2, 1, '#ffffff'); }
  // Beard, then the mouth on it.
  const h = o.hair, hD = shade(h, 0.75);
  if (o.beard === 'stubble') for (let i = 0; i < 12; i += 2) { p.px(14 + i, 12, shade(skin, 0.75)); p.px(15 + i, 13, shade(skin, 0.75)); }
  if (o.beard === 'full') { p.rect(13, 9, 1, 4, h); p.rect(26, 9, 1, 4, hD); p.rect(14, 11, 12, 3, h); p.rect(15, 14, 10, 1, hD); p.rect(17, 11, 6, 1, h); }
  if (o.beard === 'goatee') { p.rect(18, 13, 4, 2, h); p.px(18, 11, h); p.px(21, 11, h); }
  if (o.beard === 'mustache') { p.rect(17, 11, 6, 1, h); p.px(16, 12, h); p.px(23, 12, hD); }
  const lip = '#a05a55', y = 12;
  if (pose === 'cheer') { p.rect(18, 11, 4, 1, '#7d2f3a'); p.rect(19, 12, 2, 1, C.pink2); return; }
  switch (o.mouth) {
    case 'grin': p.rect(18, 11, 4, 2, '#ffffff'); p.rect(18, 12, 4, 1, '#e8e2ea'); p.px(17, 11, lip); p.px(22, 11, lip); break;
    case 'open': p.rect(18, 11, 4, 1, '#7d2f3a'); p.rect(19, 12, 2, 1, C.pink2); break;
    case 'flat': p.rect(18, y, 4, 1, lip); break;
    case 'smirk': p.rect(19, y, 3, 1, lip); p.px(22, 11, lip); break;
    case 'tongue': p.rect(18, 11, 4, 1, lip); p.rect(20, 12, 2, 1, '#f2708a'); break;
    case 'lips': p.rect(18, 11, 4, 1, '#c8344a'); p.rect(19, 12, 2, 1, '#e0405e'); break;
    case 'cat': p.px(17, 12, lip); p.px(18, 11, lip); p.px(19, 12, lip); p.px(20, 12, lip); p.px(21, 11, lip); p.px(22, 12, lip); break;
    default: p.px(18, 11, lip); p.rect(19, y, 2, 1, lip); p.px(21, 11, lip);
  }
}

function hairBack(p: Pen, o: Look) {
  const h = o.hair, d = shade(h, 0.75);
  switch (o.style) {
    case 'long': p.rect(11, 4, 3, 16, h); p.rect(26, 4, 3, 16, d); p.rect(12, 20, 2, 1, h); p.rect(26, 20, 2, 1, d); break;
    case 'wavy': for (let y = 4; y < 19; y++) { const k = Math.floor(y / 2) % 2; p.rect(11 - k, y, 3, 1, h); p.rect(26 + k, y, 3, 1, d); } break;
    case 'bob': p.rect(11, 3, 3, 10, h); p.rect(26, 3, 3, 10, d); break;
    case 'pony': p.rect(27, 2, 3, 3, h); p.rect(28, 4, 4, 9, h); p.rect(30, 5, 2, 8, d); p.rect(28, 13, 2, 2, d); p.rect(27, 3, 1, 2, '#e8319f'); break;
    case 'braids': for (let i = 0; i < 6; i++) { const c = i % 2 ? d : h; p.rect(10, 9 + i * 2, 3, 2, c); p.rect(27, 9 + i * 2, 3, 2, c); } p.rect(10, 20, 3, 1, '#e8319f'); p.rect(27, 20, 3, 1, '#e8319f'); break;
    case 'afro': p.rect(12, -5, 16, 3, h); p.rect(10, -3, 20, 14, h); p.rect(9, 0, 22, 8, h); p.rect(28, -2, 2, 12, d); break;
    case 'curly': for (const [x, y] of [[10, 2], [10, 6], [10, 10], [11, 13], [27, 2], [27, 6], [27, 10], [26, 13]] as const) p.rect(x, y, 3, 3, x > 20 ? d : h); break;
  }
}

function hairFront(p: Pen, o: Look) {
  const h = o.hair, d = shade(h, 0.75), l = shade(h, 1.3);
  if (o.style === 'bald') return;
  if (o.style === 'buzz') { p.rect(14, 1, 12, 1, h); p.rect(13, 2, 14, 2, h); p.rect(26, 2, 1, 2, d); return; }
  if (o.style === 'mohawk') { p.rect(18, -5, 4, 8, h); p.rect(21, -5, 1, 8, d); p.rect(17, -3, 1, 5, h); p.px(18, -4, l); p.rect(13, 2, 2, 2, d); p.rect(25, 2, 2, 2, d); return; }
  // The cap of hair all the others share.
  p.rect(15, 0, 10, 1, h); p.rect(13, 1, 14, 2, h); p.rect(12, 3, 2, 3, h); p.rect(26, 2, 2, 4, d); p.rect(16, 0, 4, 1, l); p.rect(15, 1, 2, 1, l);
  switch (o.style) {
    case 'short': p.rect(13, 3, 6, 1, h); p.rect(21, 3, 6, 1, d); p.rect(14, 4, 2, 1, h); break;
    case 'long': case 'wavy': p.rect(13, 3, 14, 1, h); p.rect(13, 4, 4, 1, h); p.rect(23, 4, 4, 1, d); p.rect(12, 6, 1, 6, h); p.rect(27, 6, 1, 6, d); break;
    case 'bun': p.rect(13, 3, 5, 1, h); p.rect(22, 3, 5, 1, d); p.rect(17, -4, 6, 4, h); p.rect(18, -5, 4, 1, h); p.rect(22, -4, 1, 4, d); p.rect(18, -4, 2, 1, l); p.rect(17, 0, 6, 1, '#e8319f'); break;
    case 'curly': for (const x of [13, 16, 19, 22, 25]) { p.rect(x, -1, 2, 2, h); p.rect(x, 3, 2, 1, x > 20 ? d : h); } p.px(16, -1, l); p.px(20, -1, l); break;
    case 'bob': p.rect(13, 3, 14, 2, h); p.rect(24, 3, 3, 2, d); break;
    case 'pony': p.rect(13, 3, 8, 1, h); p.rect(13, 4, 5, 1, h); p.rect(13, 5, 2, 1, h); break;
    case 'braids': p.rect(13, 3, 6, 1, h); p.rect(21, 3, 6, 1, d); p.rect(12, 5, 1, 4, h); p.rect(27, 5, 1, 4, d); break;
    case 'spiky': for (const [x, k] of [[13, 2], [16, 4], [19, 5], [22, 4], [25, 2]] as const) { p.rect(x, -k, 2, k + 1, h); p.px(x + 1, -k + 1, d); } p.rect(13, 3, 3, 1, h); p.rect(18, 3, 3, 1, h); p.rect(23, 3, 3, 1, d); break;
    case 'side': p.rect(13, 3, 11, 1, h); p.rect(13, 4, 8, 1, h); p.rect(13, 5, 4, 1, h); p.rect(23, 0, 1, 3, d); break;
    case 'afro': p.rect(13, 3, 14, 1, h); break;
  }
}

function glasses(p: Pen, g: Piece) {
  const c = g.c ?? INK;
  const ring = (x: number, fill: string) => { p.rect(x - 1, 6, 4, 1, c); p.rect(x - 1, 10, 4, 1, c); p.rect(x - 2, 7, 1, 3, c); p.rect(x + 3, 7, 1, 3, c); p.px(x + 2, 7, fill); };
  switch (g.s) {
    case 'round': ring(16, '#dbeaf2'); ring(22, '#dbeaf2'); break;
    case 'square': for (const x of [14, 21]) { p.rect(x, 6, 5, 1, c); p.rect(x, 10, 5, 1, c); p.rect(x, 6, 1, 5, c); p.rect(x + 4, 6, 1, 5, c); } p.rect(19, 7, 2, 1, c); break;
    case 'sun': p.rect(13, 6, 14, 1, c); p.rect(14, 7, 5, 3, c); p.rect(21, 7, 5, 3, c); p.rect(15, 7, 2, 1, '#6a5a8c'); p.rect(22, 7, 2, 1, '#6a5a8c'); break;
    case 'hearts': for (const x of [14, 21]) stamp(p, x, 6, ['x.x.x', 'xxxxx', 'xxxxx', '.xxx.', '..x..'].map((r) => (r === 'x.x.x' ? '.x.x.' : r)), { x: c }); p.px(15, 7, '#ffffff'); p.px(22, 7, '#ffffff'); break;
    case 'stars': for (const x of [14, 21]) stamp(p, x, 6, ['..x..', 'xxxxx', '.xxx.', '.x.x.'], { x: c }); break;
    case 'patch': for (let i = 0; i < 14; i++) p.px(13 + i, 4 + Math.floor(i / 4), c); p.rect(21, 7, 4, 3, c); break;
    case 'visor': p.rect(12, 6, 16, 4, c); p.rect(12, 9, 16, 1, shade(c, 0.6)); p.rect(14, 7, 6, 1, '#ffffff'); break;
    case 'pixel': p.rect(12, 6, 16, 1, c); p.rect(14, 7, 5, 1, c); p.rect(21, 7, 5, 1, c); p.rect(15, 8, 4, 1, c); p.rect(22, 8, 4, 1, c); p.rect(16, 9, 2, 1, c); p.rect(23, 9, 2, 1, c); p.px(15, 7, '#fff'); p.px(16, 8, '#fff'); p.px(22, 7, '#fff'); p.px(23, 8, '#fff'); break;
  }
}

function hat(p: Pen, g: Piece) {
  const c = g.c ?? '#c97f89', d = shade(c, 0.78), l = shade(c, 1.18), c2 = g.d ?? '#ffffff';
  switch (g.s) {
    case 'cap': p.rect(14, -2, 12, 1, c); p.rect(13, -1, 14, 4, c); p.rect(26, -1, 1, 4, d); p.rect(15, -1, 3, 1, l); p.rect(24, 3, 8, 1, d); p.rect(13, 3, 12, 1, d); p.px(20, -2, l); break;
    case 'beanie': p.rect(14, -3, 12, 1, c); p.rect(13, -2, 14, 4, c); p.rect(26, -2, 1, 4, d); p.rect(12, 2, 16, 2, l); for (let i = 0; i < 8; i++) p.px(13 + i * 2, 2, c); p.rect(18, -6, 4, 3, '#fbf4ea'); break;
    case 'straw': p.rect(7, 2, 26, 1, c); p.rect(8, 3, 24, 1, d); p.rect(14, -3, 12, 5, l); p.rect(25, -3, 1, 5, c); p.rect(14, 0, 12, 2, c2); break;
    case 'beret': p.rect(13, -2, 16, 3, c); p.rect(12, -1, 18, 3, c); p.rect(28, 0, 2, 2, d); p.rect(15, -2, 4, 1, l); p.rect(20, -4, 1, 2, d); p.rect(14, 2, 12, 1, d); break;
    case 'bow': stamp(p, 14, -5, ['xx......xx', 'xxxx..xxxx', 'xxxxyyxxxx', 'xxxxyyxxxx', 'xxx....xxx', 'xx......xx'], { x: c, y: d }); break;
    case 'cowboy': p.rect(6, 2, 28, 1, c); p.rect(7, 1, 3, 1, c); p.rect(30, 1, 3, 1, c); p.rect(8, 3, 24, 1, d); p.rect(14, -4, 12, 6, c); p.rect(18, -4, 4, 1, d); p.rect(25, -4, 1, 6, d); p.rect(14, 0, 12, 1, c2); break;
    case 'party': for (let i = 0; i < 8; i++) p.rect(20 - Math.floor((i + 1) / 2), -7 + i, 1 + i, 1, i % 3 === 2 ? c2 : c); p.rect(19, -9, 3, 2, c2); break;
    case 'chef': p.rect(12, -7, 16, 5, c); p.rect(11, -6, 18, 3, c); p.rect(14, -2, 12, 4, c); p.rect(25, -2, 1, 4, '#d8d2dc'); p.rect(14, 1, 12, 1, '#d8d2dc'); p.px(17, -4, '#d8d2dc'); p.px(22, -4, '#d8d2dc'); break;
    case 'crown': {
      const k = g.m === 'tall' ? 2 : 0;
      p.rect(14, -1 - k, 12, 3 + k, c); p.rect(25, -1 - k, 1, 3 + k, d); p.rect(14, 1, 12, 1, d);
      for (const x of [14, 19, 24]) { p.rect(x, -4 - k, 2, 3, c); p.px(x, -5 - k, l); }
      for (const x of [16, 20, 23]) p.px(x, 0, c2);
      if (k) { p.rect(19, -2, 2, 2, '#e0405e'); p.px(15, -2, c2); p.px(24, -2, c2); }
      break;
    }
    case 'ears': for (const [x, m] of [[12, 0], [23, 1]] as const) stamp(p, x, -4, m ? ['....x', '..xxx', '.xyyx', 'xxyyx', 'xxxxx'] : ['x....', 'xxx..', 'xyyx.', 'xyyxx', 'xxxxx'], { x: c, y: c2 }); break;
    case 'bunny': for (const x of [14, 22]) { p.rect(x, -9, 4, 10, c); p.rect(x + 1, -8, 2, 8, c2); } p.rect(13, 0, 14, 1, d); break;
    case 'pirate': p.rect(9, 0, 22, 2, c); p.rect(11, -2, 18, 2, c); p.rect(14, -4, 12, 2, c); p.rect(9, 1, 22, 1, C.yel1); stamp(p, 18, -4, ['xxxx', 'x..x', 'xxxx', '.xx.'], { x: c2 }); break;
    case 'viking': p.rect(14, -3, 12, 2, c); p.rect(13, -1, 14, 4, c); p.rect(26, -1, 1, 4, d); p.rect(19, -3, 2, 6, l); p.rect(13, 2, 14, 1, d); stamp(p, 7, -5, ['x.....', 'xx....', 'xxx...', '.xxxx.', '..xxxx'], { x: c2 }); stamp(p, 27, -5, ['.....x', '....xx', '...xxx', '.xxxx.', 'xxxx..'], { x: c2 }); break;
    case 'wizard': for (let i = 0; i < 10; i++) p.rect(20 - Math.floor(i * 0.65) + (i < 3 ? 2 : 0), -9 + i, 1 + Math.floor(i * 1.3), 1, i > 7 ? c2 : c); p.rect(8, 1, 24, 1, c); p.rect(9, 2, 22, 1, d); p.px(18, -3, c2); p.px(21, -1, c2); break;
    case 'halo': p.rect(14, -6, 12, 1, c); p.rect(12, -5, 2, 1, c); p.rect(26, -5, 2, 1, c); p.rect(14, -4, 12, 1, shade(c, 0.85)); break;
    case 'ice': for (const [x, h] of [[11, 4], [15, 7], [19, 10], [23, 7], [27, 4]] as const) { p.rect(x, -1 - h, 2, h, c); p.px(x, -1 - h, d); p.rect(x + 1, -h, 1, h - 1, c2); } p.rect(11, -1, 18, 3, c); p.rect(12, 0, 16, 1, d); break;
    case 'chili': p.rect(14, -2, 12, 3, c); p.rect(15, -5, 11, 3, c); p.rect(18, -8, 9, 3, c); p.rect(22, -10, 6, 2, c); p.rect(15, -4, 2, 3, '#ff8f7a'); p.rect(26, -12, 3, 2, d); p.rect(28, -14, 1, 2, d); p.rect(11, 0, 18, 2, c2); break;
    case 'jester': p.rect(11, -1, 18, 3, d); p.rect(12, -4, 8, 3, c); p.rect(20, -4, 8, 3, d); p.rect(9, -7, 6, 3, c); p.rect(7, -6, 2, 4, c); p.rect(25, -7, 6, 3, d); p.rect(31, -6, 2, 4, d); p.rect(17, -9, 6, 5, c); p.rect(6, -2, 3, 3, d); p.rect(31, -2, 3, 3, c); p.rect(18, -11, 3, 3, d); break;
    case 'wreath': p.rect(11, -1, 18, 3, c); p.rect(12, 1, 16, 1, c2); for (const [x, q] of [[11, d], [15, '#fff3a6'], [19, d], [23, '#ffffff'], [27, d]] as const) { p.rect(x, -3, 3, 3, q); p.px(x + 1, -2, '#ffc928'); } break;
    case 'ufo': p.rect(9, -7, 22, 3, c); p.rect(12, -4, 16, 1, c2); p.rect(15, -10, 10, 3, '#9be8ff'); p.rect(17, -11, 6, 1, '#9be8ff'); for (const x of [11, 16, 22, 27]) p.rect(x, -6, 2, 1, d); break;
    case 'octopus': p.rect(13, -9, 14, 8, c); p.rect(15, -10, 10, 1, c); p.rect(24, -8, 2, 6, c2); p.rect(16, -6, 2, 2, INK); p.rect(21, -6, 2, 2, INK); for (const x of [9, 13, 24, 28]) { p.rect(x, -1, 3, 3, c); p.rect(x, 2, 2, 3, c2); } break;
    case 'headphones': p.rect(14, -2, 12, 1, INK); p.rect(12, -1, 2, 6, INK); p.rect(26, -1, 2, 6, INK); p.rect(10, 5, 3, 6, c); p.rect(27, 5, 3, 6, d); break;
  }
}

/* ---------------- worn on the body ---------------- */

function behind(p: Pen, g: Piece) {
  const c = g.c ?? '#fff', d = shade(c, 0.8), c2 = g.d ?? d;
  if (g.s === 'cape') { p.rect(12, 14, 16, 12, c); p.rect(11, 20, 18, 8, c); p.rect(27, 16, 2, 12, d); p.rect(11, 27, 18, 1, d); }
  if (g.s === 'wings') {
    const L = ['.xx.......', 'xxxxx.....', 'xyyxxxx...', 'xyyyyxxxx.', '.xyyyyyyxx', '..xxyyyyyx', '...xyyyyxx', '..xyyyyx..', '..xyyxx...', '...xx.....'];
    stamp(p, 4, 9, L, { x: c, y: c2 });
    stamp(p, 26, 9, L.map((r) => [...r].reverse().join('')), { x: c, y: c2 });
  }
  if (g.s === 'crystal') for (const [x, y, w, h] of [[8, 6, 3, 12], [4, 10, 3, 10], [1, 15, 2, 7], [10, 16, 3, 9], [6, 20, 2, 6]] as const) for (const flip of [false, true]) { const X = flip ? 40 - x - w : x; p.rect(X, y, w, h, c); p.rect(X + (flip ? 0 : w - 1), y + 1, 1, h - 1, c2); p.px(X + 1, y - 1, '#ffffff'); p.px(X + 1, y + h, c2); }
  if (g.s === 'jetpack') { p.rect(9, 12, 6, 13, c); p.rect(25, 12, 6, 13, c); p.rect(13, 12, 2, 13, d); p.rect(29, 12, 2, 13, d); p.rect(10, 10, 4, 2, c2); p.rect(26, 10, 4, 2, c2); p.rect(14, 16, 12, 3, INK); for (const x of [10, 26]) { p.rect(x, 25, 4, 3, '#ffc928'); p.rect(x + 1, 28, 2, 4, '#ff8a1f'); } }
  if (g.s === 'tentacles') for (const [pts, flip] of [[[[12, 18], [9, 19], [6, 17], [4, 14], [3, 11], [5, 8]], false], [[[12, 21], [8, 23], [5, 25], [2, 24], [1, 21]], false], [[[12, 18], [9, 19], [6, 17], [4, 14], [3, 11], [5, 8]], true], [[[12, 21], [8, 23], [5, 25], [2, 24], [1, 21]], true]] as const) pts.forEach(([x, y], i) => { const X = flip ? 37 - x : x; p.rect(X, y, 4, 4, c); p.px(X + 1, y + 2, i % 2 ? c2 : d); p.px(X + 2, y + 1, c2); });
  if (g.s === 'backpack') { p.rect(12, 14, 16, 9, c); p.rect(26, 14, 2, 9, d); }
  if (g.s === 'guitar') { for (let i = 0; i < 12; i++) p.rect(25 + Math.floor(i * 0.7), 12 - i, 2, 1, '#6b4b3c'); p.rect(32, 0, 3, 2, INK); p.rect(10, 17, 6, 6, c); p.rect(9, 19, 6, 5, c); p.rect(10, 23, 4, 1, d); }
}

function front(p: Pen, g: Piece) {
  const c = g.c ?? '#fff', d = shade(c, 0.8);
  switch (g.s) {
    case 'scarf': p.rect(15, 13, 10, 3, c); p.rect(15, 15, 10, 1, d); p.rect(21, 16, 3, 5, c); p.rect(21, 20, 3, 1, d); break;
    case 'bag': for (let i = 0; i < 9; i++) p.px(15 + i, 14 + i, '#6b4b3c'); p.rect(23, 20, 5, 5, c); p.rect(23, 20, 5, 1, shade(c, 1.15)); p.px(25, 22, C.yel1); break;
    case 'bowtie': stamp(p, 17, 14, ['xx..xx', 'xxyyxx', 'xx..xx'], { x: c, y: d }); break;
    case 'necklace': p.px(17, 14, c); p.px(18, 15, c); p.px(21, 15, c); p.px(22, 14, c); p.rect(19, 16, 2, 2, c); p.px(19, 16, '#ffffff'); break;
    case 'backpack': p.rect(16, 14, 1, 7, d); p.rect(23, 14, 1, 7, d); break;
    case 'cape': p.rect(15, 14, 10, 1, c); p.px(20, 14, C.yel1); break;
  }
}

/* ---------------- a companion, and what is in the air ---------------- */

function pet(p: Pen, g: Piece) {
  const c = g.c ?? '#fff', d = shade(c, 0.78), c2 = g.d ?? '#ffffff';
  const key = { x: c, d, y: c2, k: INK, w: '#ffffff', p: '#f2708a', g: C.yel1 };
  const at = (rows: readonly string[]) => stamp(p, 31, 32 - rows.length, rows, key);
  switch (g.s) {
    case 'cat': return at(['x....x....', 'xx..xx....', 'xxxxxx...x', 'xkxxkx...x', 'xxpxxx..xx', '.yyyxxxxx.', '.yyxxxxxd.', '.yxxxxxxd.', '.x.x..x.d.']);
    case 'dog': return at(['dd...dd...', 'ddxxxdd...', 'dxxxxxd...', '.kxxxk...x', '.xxkxx..x.', '..yyyxxxx.', '..yyxxxxd.', '..xxxxxxd.', '..x.x.x.d.']);
    case 'chick': return at(['...xx...', '..xxxx..', '.xxkxxk.', '.xxxxgg.', 'xxxxxx..', 'xdxxxxd.', '.xxxxx..', '..g.g...']);
    case 'bunny': return at(['.x..x...', '.y..y...', '.x..x...', '.xxxx...', '.kxxk...', '.xxpx...', '.xxxxxx.', '.xxxxxxw', '.xx..xx.']);
    case 'frog': return at(['.ww..ww..', '.wk..wk..', 'xxxxxxxx.', 'xkxxxxkx.', 'xxkkkkxx.', '.xxxxxx..', 'dxxxxxxd.', 'dd.xx.dd.']);
    case 'robot': return at(['....p....', '....k....', '.xxxxxxx.', '.xyyxyyx.', '.xxxxxxx.', '...xxx...', '.xxxxxxx.', '.xxyyyxx.', '.ddddddd.', '.kk...kk.']);
    case 'ghost': return at(['..xxxx..', '.xxxxxx.', 'xxkxxkxx', 'xxkxxkxx', 'xpxxxxpx', 'xxxkkxxx', 'xxxxxxxd', 'x.xx.xxd', '........', '........']);
    case 'dragon': return at(['.g..g.....', '.xxxx..y..', 'xxkxx.yyy.', 'xxxxx.yyyy', 'pgg.xxxxy.', '...xxxxxx.', '...gxxxxxx', '...gxxxx.x', '...x..x..x']);
    case 'unicorn': return at(['g.........', '.g.x......', '..xxy.....', '.xxxyy....', 'xxkxyy....', 'xxxxyyxxx.', '...xyxxxxy', '...xxxxxxy', '...x.x.x.y', '...x.x.x..']);
  }
}

function aura(p: Pen, g: Piece) {
  const c = g.c ?? '#fff', c2 = g.d ?? '#ffffff';
  const spots = [[4, 2], [34, 0], [7, 14], [35, 12], [3, 24], [9, -5], [31, -6], [36, 21]] as const;
  switch (g.s) {
    case 'hearts': spots.forEach(([x, y], i) => stamp(p, x, y, i % 2 ? ['x.x', 'xxx', '.x.'] : ['.x.x.', 'xxxxx', '.xxx.', '..x..'], { x: c })); break;
    case 'snow': for (let i = 0; i < 26; i++) { const x = (i * 17) % 40, y = ((i * 29) % 40) - 8; p.px(x, y, c); if (i % 4 === 0) { p.px(x + 1, y, c); p.px(x, y + 1, c); p.px(x + 1, y + 1, c); } } break;
    case 'sparkle': for (const [x, y] of spots) { p.rect(x + 1, y - 1, 1, 5, c); p.rect(x - 1, y + 1, 5, 1, c); p.px(x + 1, y + 1, '#ffffff'); } break;
    case 'fire': for (let i = 0; i < 13; i++) { const x = 7 + i * 2, h = 6 + ((i * 7) % 9); p.rect(x, 32 - h, 2, h, c); p.rect(x, 32 - Math.floor(h * 0.55), 2, Math.floor(h * 0.55), c2); } for (const [x, y] of [[8, 14], [31, 11], [6, 6], [33, 3]] as const) p.rect(x, y, 2, 2, c); break;
    case 'aurora': for (let i = 0; i < 38; i++) { const y = 2 + Math.round(Math.sin(i / 4) * 4), h = 9 + ((i * 5) % 7); p.rect(1 + i, y - 6, 1, h, i % 3 ? c : c2); p.px(1 + i, y - 7, '#ffffff'); } break;
    case 'planets': for (let a = 0; a < 360; a += 5) p.px(Math.round(20 + Math.cos((a * Math.PI) / 180) * 19), Math.round(12 + Math.sin((a * Math.PI) / 180) * 7), '#8f7bf0'); p.rect(1, 8, 5, 5, c); p.rect(2, 7, 3, 7, c); p.rect(33, 13, 6, 5, c2); p.rect(31, 15, 10, 1, '#ffffff'); p.rect(28, 2, 3, 3, '#ff5ca8'); p.rect(8, 20, 3, 3, '#5fd38d'); break;
    case 'bubbles': for (const [x, y, r] of [[3, 4, 5], [34, 0, 4], [6, 17, 3], [35, 13, 5], [2, 26, 4], [30, -6, 3], [11, -5, 3], [36, 25, 3]] as const) { p.rect(x + 1, y, r - 1, 1, c); p.rect(x + 1, y + r, r - 1, 1, c); p.rect(x, y + 1, 1, r - 1, c); p.rect(x + r, y + 1, 1, r - 1, c); p.px(x + 1, y + 1, c2); } break;
    case 'rainbow': RAINBOW.forEach((r, i) => { const R = 19 - i; for (let a = 0; a <= 180; a += 2) p.px(Math.round(20 + Math.cos((a * Math.PI) / 180) * R), Math.round(14 - Math.sin((a * Math.PI) / 180) * R), r); }); break;
  }
}
