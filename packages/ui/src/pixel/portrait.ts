import { C, type Painter } from './paint';
import type { Look } from './person';

/*
 * The character up close, in the same pixels and palette as the city: 16×21 art pixels with
 * three rows of headroom for a bun, a beanie's pompom or a crown. Feet at the bottom row.
 * Used in the wardrobe, on Home, in the profile and when a resident talks to her.
 */

export const PORTRAIT = { w: 16, h: 24 };

export type PortraitPose = 'stand' | 'cheer' | 'wave-a' | 'wave-b';

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
};

export function portrait(base: Painter, o: Look, pose: PortraitPose, sit = false) {
  const px = (x: number, y: number, c: string) => base.px(x, y + 3, c);
  const rect = (x: number, y: number, w: number, h: number, c: string) => base.rect(x, y + 3, w, h, c);
  const ink = '#4a3530';
  const skin = o.skin, skinD = shade(skin, 0.86);
  const top = o.top, topD = shade(top, 0.8), topL = shade(top, 1.06);
  const hair = o.hair, hairD = shade(hair, 0.75), hairL = shade(hair, 1.25);
  const pants = o.cut === 'overalls' ? '#8fafcb' : '#76564e';

  // Long hair falls behind the shoulders.
  if (o.style === 'long') { rect(3, 3, 1, 10, hair); rect(12, 3, 1, 10, hairD); rect(4, 9, 1, 3, hair); rect(11, 9, 1, 3, hairD); }

  // Legs and shoes.
  if (o.cut === 'dress') {
    rect(5, 18, 2, sit ? 1 : 2, skin); rect(9, 18, 2, sit ? 1 : 2, skinD);
  } else {
    rect(5, 16, 2, sit ? 3 : 4, pants); rect(9, 16, 2, sit ? 3 : 4, shade(pants, 0.85));
  }
  const shoe = sit ? 19 : 20;
  rect(4, shoe, 3, 1, ink); rect(9, shoe, 3, 1, ink);
  if (sit) { px(6, shoe, '#76564e'); px(11, shoe, '#76564e'); }

  // Arms.
  const sleeve = (x: number) => { rect(x, 10, 1, 2, x > 8 ? topD : top); rect(x, 12, 1, 3, x > 8 ? skinD : skin); };
  if (pose === 'cheer') {
    rect(2, 6, 1, 4, skin); px(3, 10, top);
    rect(13, 6, 1, 4, skinD); px(12, 10, topD);
  } else if (pose === 'wave-a' || pose === 'wave-b') {
    sleeve(3);
    px(12, 10, topD);
    if (pose === 'wave-a') rect(13, 5, 1, 5, skinD);
    else { px(13, 9, skinD); px(13, 8, skinD); px(14, 7, skinD); px(14, 6, skinD); px(14, 5, skinD); }
  } else {
    sleeve(3);
    sleeve(12);
  }

  // Body.
  rect(4, 9, 8, 7, top);
  rect(11, 9, 1, 7, topD);
  rect(4, 9, 1, 1, topL);
  px(7, 9, skin); px(8, 9, skinD);
  if (o.cut === 'dress') { rect(3, 15, 10, 3, top); rect(11, 15, 2, 3, topD); rect(3, 17, 10, 1, topD); }
  if (o.cut === 'stripes') { rect(4, 11, 8, 1, C.pink1); rect(4, 13, 8, 1, C.pink1); px(11, 11, C.pink2); px(11, 13, C.pink2); }
  if (o.cut === 'hoodie') { px(4, 9, topD); px(11, 9, topD); px(6, 10, C.white); px(9, 10, C.white); rect(6, 13, 4, 1, topD); }
  if (o.cut === 'overalls') { rect(5, 11, 6, 5, '#8fafcb'); rect(10, 11, 1, 5, '#7698b8'); px(5, 9, '#8fafcb'); px(5, 10, '#8fafcb'); px(10, 9, '#7698b8'); px(10, 10, '#7698b8'); px(5, 11, C.yel1); px(10, 11, C.yel1); }

  // Extras worn on the body.
  if (o.extra === 'scarf') { rect(4, 9, 8, 2, C.pink2); rect(11, 9, 1, 2, C.pink3); rect(9, 11, 2, 3, C.pink2); px(10, 13, C.pink3); }
  if (o.extra === 'bag') { for (let i = 0; i < 7; i++) px(4 + i, 9 + Math.floor(i * 0.8), '#a9806c'); rect(10, 14, 4, 3, C.peach2); rect(10, 14, 4, 1, C.peach1); }

  // The mayor's sash and medal.
  if (o.mayor) {
    for (let i = 0; i < 7; i++) { px(4 + i, 9 + i, C.yel1); px(5 + i, 9 + i, C.yel0); }
    px(11, 15, C.yel1);
    px(7, 12, C.yel2); px(8, 12, C.yel1); px(7, 13, C.yel1); px(8, 13, C.pink2);
  }

  // Head.
  rect(4, 2, 8, 7, skin);
  rect(11, 2, 1, 7, skinD);
  px(4, 8, skinD); px(11, 8, skinD);
  // Face.
  px(6, 5, ink); px(6, 6, ink); px(9, 5, ink); px(9, 6, ink);
  px(5, 7, C.pink1); px(10, 7, C.pink1);
  if (pose === 'cheer') { px(7, 7, ink); px(8, 7, ink); px(7, 8, C.pink2); px(8, 8, C.pink2); }
  else { px(7, 8, '#a06a5e'); px(8, 8, '#a06a5e'); }

  // Hair on top.
  rect(5, 0, 6, 1, hair);
  rect(4, 1, 8, 1, hair);
  rect(11, 1, 1, 1, hairD);
  px(6, 0, hairL); px(7, 0, hairL);
  if (o.style === 'short') { rect(4, 2, 3, 1, hair); rect(9, 2, 3, 1, hairD); px(4, 3, hair); px(11, 3, hairD); px(4, 4, hair); px(11, 4, hairD); }
  if (o.style === 'long') { rect(4, 2, 8, 1, hair); px(4, 3, hair); px(11, 3, hairD); px(5, 3, hair); px(10, 3, hairD); }
  if (o.style === 'bun') { rect(4, 2, 3, 1, hair); rect(9, 2, 3, 1, hairD); px(4, 3, hair); px(11, 3, hairD); rect(6, -2, 4, 2, hair); px(9, -2, hairD); px(7, -3, hair); px(8, -3, hairD); px(6, -2, hairL); }
  if (o.style === 'curly') {
    rect(3, 1, 1, 6, hair); rect(12, 1, 1, 6, hairD);
    rect(4, 2, 8, 1, hair); px(4, 3, hair); px(11, 3, hairD);
    for (const x of [4, 6, 8, 10]) px(x, -1, hair);
    px(2, 3, hair); px(2, 5, hair); px(13, 3, hairD); px(13, 5, hairD);
    px(5, 2, hairL); px(9, 2, hairL);
  }

  // Glasses.
  if (o.glasses === 'round') {
    for (const ex of [6, 9]) { px(ex - 1, 4, ink); px(ex, 4, ink); px(ex + 1, 4, ink); px(ex - 1, 5, ink); px(ex + 1, 5, ink); px(ex - 1, 6, ink); px(ex + 1, 6, ink); px(ex, 7, ink); }
    px(6, 6, C.blue0); px(9, 6, C.blue0);
  }
  if (o.glasses === 'sun') { rect(5, 5, 3, 2, ink); rect(8, 5, 3, 2, ink); px(5, 5, '#6a5a8c'); px(8, 5, '#6a5a8c'); }
  if (o.glasses === 'star-glasses') for (const ex of [6, 9]) { px(ex, 4, C.yel1); px(ex - 1, 5, C.yel1); px(ex + 1, 5, C.yel1); px(ex, 5, C.yel0); px(ex, 6, C.yel1); }

  // Hats.
  if (o.hat === 'cap') { rect(4, -1, 8, 3, C.pink2); rect(11, -1, 1, 3, C.pink3); px(5, -1, C.pink1); rect(11, 2, 4, 1, C.pink3); }
  if (o.hat === 'beanie') { rect(4, -1, 8, 3, '#8fafcb'); rect(11, -1, 1, 3, '#7698b8'); rect(4, 2, 8, 1, '#b6cce0'); rect(7, -3, 2, 2, C.cream0); }
  if (o.hat === 'straw') { rect(1, 1, 14, 1, C.yel1); rect(2, 2, 12, 1, C.yel2); rect(5, -1, 6, 2, C.yel0); rect(5, 0, 6, 1, C.pink2); }
  if (o.hat === 'crown') { rect(5, -1, 6, 2, C.yel1); px(5, -2, C.yel1); px(7, -2, C.yel1); px(8, -2, C.yel1); px(10, -2, C.yel1); px(7, -3, C.yel0); px(5, -3, C.yel0); px(10, -3, C.yel0); px(7, -1, C.pink2); px(9, 0, C.yel0); }
  if (o.hat === 'headphones') { rect(5, -1, 6, 1, ink); px(4, 0, ink); px(11, 0, ink); rect(3, 3, 2, 3, C.pink2); rect(11, 3, 2, 3, C.pink3); }
  if (o.extra === 'flower') { px(4, 0, C.yel0); px(3, 1, C.yel0); px(5, 1, C.yel0); px(4, 2, C.yel0); px(4, 1, C.pink2); }
}
