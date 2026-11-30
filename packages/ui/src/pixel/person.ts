import { C, type Painter } from './paint';

/*
 * People in pixels: residents, the regulars and the mayor herself, in her own hair, skin and
 * clothes. 7×10 art pixels plus two rows of headroom for a bun or a crown; feet at (3, 11).
 */

export interface Look {
  readonly skin: string;
  readonly hair: string;
  readonly style: 'short' | 'long' | 'bun' | 'curly';
  readonly top: string;
  /** Dress, stripes, hoodie, overalls: a few shapes worth a pixel or two. */
  readonly cut?: 'tee' | 'dress' | 'stripes' | 'hoodie' | 'overalls';
  readonly hat?: string | null;
  readonly glasses?: string | null;
  /** Scarf, bag or a flower in the hair (drawn up close). */
  readonly extra?: string | null;
  readonly mayor?: boolean;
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
  const pants = o.cut === 'overalls' ? '#8fafcb' : '#76564e';
  // Legs and shoes.
  if (pose === 'sit') {
    p.rect(2, 7, 3, 1, pants); p.px(4, 8, pants); p.px(5, 8, ink);
  } else if (pose === 'walk') {
    p.px(1, 7, pants); p.px(1, 8, pants); p.px(4, 7, pants); p.px(5, 8, pants);
    p.px(1, 9, ink); p.px(5, 9, ink);
  } else {
    p.rect(2, 7, 1, 2, pants); p.rect(4, 7, 1, 2, pants);
    p.px(2, 9, ink); p.px(4, 9, ink);
  }
  // Body and arms.
  p.rect(1, 4, 5, 3, top);
  p.rect(5, 4, 1, 3, topD);
  if (o.cut === 'dress') { p.rect(1, 7, 5, 1, top); p.px(5, 7, topD); }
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
  p.rect(1, 0, 5, 1, h); p.px(5, 0, hd);
  p.px(1, 1, h); p.px(5, 1, hd);
  if (o.style === 'long') { p.rect(0, 1, 1, 4, h); p.rect(6, 1, 1, 4, hd); p.px(1, 2, h); }
  if (o.style === 'bun') { p.rect(2, -1, 3, 1, h); p.px(3, -2, hd); }
  if (o.style === 'curly') { p.px(0, 0, h); p.px(6, 0, hd); p.px(0, 1, h); p.px(6, 1, hd); p.px(3, -1, h); }
  // Glasses and hats.
  if (o.glasses) { const g = o.glasses === 'sun' ? ink : o.glasses === 'star-glasses' ? C.yel1 : '#76564e'; p.px(2, 2, g); p.px(3, 2, g); p.px(4, 2, g); }
  if (o.hat === 'crown') { p.rect(1, -1, 5, 1, C.yel1); p.px(1, -2, C.yel1); p.px(3, -2, C.yel1); p.px(5, -2, C.yel1); p.px(3, -1, C.pink2); }
  else if (o.hat === 'cap') { p.rect(1, -1, 5, 1, C.pink2); p.rect(1, 0, 6, 1, C.pink3); }
  else if (o.hat === 'beanie') { p.rect(1, -1, 5, 2, C.lav2); p.px(3, -2, C.lav1); }
  else if (o.hat === 'straw') { p.rect(0, 0, 7, 1, C.yel1); p.rect(2, -1, 3, 1, C.yel0); }
  else if (o.hat === 'headphones') { p.rect(1, -1, 5, 1, ink); p.px(0, 1, C.pink2); p.px(6, 1, C.pink2); }
}
