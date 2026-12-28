import { C, type Painter } from './paint';

/*
 * People in pixels: residents, the regulars and the mayor herself, in her own hair, skin and
 * clothes. 7×10 art pixels plus two rows of headroom for a bun or a crown; feet at (3, 11).
 */

/** A piece of clothing: a shape the painter knows, its colours, and a mark on it. */
export interface Piece {
  readonly s: string;
  readonly c?: string;
  readonly d?: string;
  readonly m?: string;
}

export interface Look {
  readonly skin: string;
  readonly hair: string;
  readonly style: string;
  readonly top: string;
  /** Dress, stripes, hoodie, overalls: a few shapes worth a pixel or two. */
  readonly cut?: string;
  readonly hat?: string | null;
  readonly glasses?: string | null;
  /** Scarf, bag or a flower in the hair (drawn up close). */
  readonly extra?: string | null;
  readonly mayor?: boolean;
  /* What the close-up shows, and the little figure hints at. */
  readonly eyes?: string;
  readonly eyeColor?: string;
  readonly mouth?: string;
  readonly face?: string;
  readonly beard?: string;
  readonly topArt?: Piece;
  readonly bottom?: Piece;
  readonly shoes?: Piece;
  readonly hatArt?: Piece;
  readonly glassesArt?: Piece;
  readonly extraArt?: Piece;
  readonly pet?: Piece;
  readonly aura?: Piece;
}

export const PERSON = { w: 7, h: 12, cx: 3, cy: 11 };

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
};

export function person(base: Painter, o: Look, pose: 'stand' | 'walk' | 'sit' | 'cheer') {
  const p = { px: (x: number, y: number, c: string) => base.px(x, y + 2, c), rect: (x: number, y: number, w: number, h: number, c: string) => base.rect(x, y + 2, w, h, c) };
  const ink = '#4a3530';
  const top = o.top, topD = shade(top, 0.8);
  const pants = o.cut === 'overalls' ? '#8fafcb' : (o.bottom?.c ?? '#76564e');
  const shoe = o.shoes?.c ?? ink;
  // Legs and shoes.
  if (pose === 'sit') {
    p.rect(2, 7, 3, 1, pants); p.px(4, 8, pants); p.px(5, 8, shoe);
  } else if (pose === 'walk') {
    p.px(1, 7, pants); p.px(1, 8, pants); p.px(4, 7, pants); p.px(5, 8, pants);
    p.px(1, 9, shoe); p.px(5, 9, shoe);
  } else {
    p.rect(2, 7, 1, 2, pants); p.rect(4, 7, 1, 2, pants);
    p.px(2, 9, shoe); p.px(4, 9, shoe);
  }
  // Body and arms.
  p.rect(1, 4, 5, 3, top);
  p.rect(5, 4, 1, 3, topD);
  if (o.cut === 'dress' || o.cut === 'robe') { p.rect(1, 7, 5, 1, top); p.px(5, 7, topD); }
  if (o.cut === 'stripes') p.rect(1, 5, 5, 1, C.pink1);
  if (o.cut === 'overalls') { p.rect(2, 5, 3, 2, '#8fafcb'); }
  if (o.cut === 'hoodie') p.px(3, 4, topD);
  if (o.mayor) { p.px(1, 4, C.yel1); p.px(2, 5, C.yel1); p.px(3, 6, C.yel1); }
  if (pose === 'cheer') { p.px(0, 3, o.skin); p.px(0, 2, o.skin); p.px(6, 3, o.skin); p.px(6, 2, o.skin); }
  else { p.rect(0, 4, 1, 3, o.skin); p.rect(6, 4, 1, 3, shade(o.skin, 0.88)); p.px(0, 4, top); p.px(6, 4, topD); }
  // Head.
  p.rect(1, 1, 5, 3, o.skin);
  p.rect(5, 1, 1, 3, shade(o.skin, 0.9));
  p.px(2, 2, ink); p.px(4, 2, ink);
  p.px(1, 3, C.pink1); p.px(5, 3, C.pink1);
  // Hair.
  const h = o.hair, hd = shade(o.hair, 0.78);
  if (o.style !== 'bald') { p.rect(1, 0, 5, 1, h); p.px(5, 0, hd); }
  if (o.style !== 'bald' && o.style !== 'mohawk') { p.px(1, 1, h); p.px(5, 1, hd); }
  if (o.style === 'long' || o.style === 'wavy' || o.style === 'braids' || o.style === 'bob') { p.rect(0, 1, 1, 4, h); p.rect(6, 1, 1, 4, hd); p.px(1, 2, h); }
  if (o.style === 'mohawk' || o.style === 'spiky') { p.px(3, -1, h); p.px(3, -2, h); if (o.style === 'spiky') { p.px(1, -1, h); p.px(5, -1, h); } }
  if (o.style === 'bun' || o.style === 'pony') { p.rect(2, -1, 3, 1, h); p.px(3, -2, hd); }
  if (o.style === 'curly' || o.style === 'afro') { p.px(0, 0, h); p.px(6, 0, hd); p.px(0, 1, h); p.px(6, 1, hd); p.px(3, -1, h); }
  // Glasses and hats: at this size, a colour and a hint of the shape.
  const g = o.glassesArt?.c ?? (o.glasses ? '#76564e' : null);
  if (g) { p.px(2, 2, g); p.px(3, 2, g); p.px(4, 2, g); }
  const hat = o.hatArt;
  if (hat) {
    const c = hat.c ?? C.pink2, c2 = hat.d ?? shade(c, 0.8);
    switch (hat.s) {
      case 'crown': p.rect(1, -1, 5, 1, c); p.px(1, -2, c); p.px(3, -2, c); p.px(5, -2, c); p.px(3, -1, c2); break;
      case 'straw': case 'cowboy': case 'pirate': p.rect(0, 0, 7, 1, c); p.rect(2, -1, 3, 1, c); break;
      case 'ears': p.px(1, -1, c); p.px(5, -1, c); break;
      case 'bunny': p.rect(1, -2, 1, 2, c); p.rect(5, -2, 1, 2, c); break;
      case 'viking': p.rect(1, -1, 5, 2, c); p.px(0, -2, c2); p.px(6, -2, c2); p.px(0, -1, c2); p.px(6, -1, c2); break;
      case 'wizard': case 'party': p.rect(0, 0, 7, 1, c); p.rect(2, -1, 3, 1, c); p.px(3, -2, c); break;
      case 'halo': p.rect(2, -2, 3, 1, c); break;
      case 'headphones': p.rect(1, -1, 5, 1, ink); p.px(0, 1, c); p.px(6, 1, c); break;
      case 'chef': p.rect(1, -2, 5, 2, c); break;
      default: p.rect(1, -1, 5, 1, c); p.rect(1, 0, hat.s === 'cap' ? 6 : 5, 1, shade(c, 0.85));
    }
  }
}
