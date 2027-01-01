import type { KTrick } from '@krazy/economy';
import { bit, type KrazykFace } from '@krazy/ui';
import { ACT } from './Performer';

/*
 * The tricks, played out in the garden: the same faces and the same length as on the card, with
 * the moves and the sparks painted on the ground's own canvas. `t` is milliseconds since it began.
 */
export const trickTime = (k: KTrick) => ACT[k][ACT[k].length - 1]![1];
export const faceAt = (k: KTrick, t: number): KrazykFace => ACT[k].find(([, until]) => t < until)?.[0] ?? '';
/** Those that get everyone near dancing. */
export const spreads = (k: KTrick) => k === 'dj' || k === 'lights' || k === 'king';

/** Where the body is during it, from where it stands. */
export function moveAt(k: KTrick, t: number): readonly [number, number] {
  const s = t / 1000;
  switch (k) {
    case 'hop': return [0, -Math.round(Math.abs(Math.sin(s * 7)) * 16)];
    case 'doze': return t < 1500 ? [0, Math.round(Math.sin(s * 3))] : [0, -Math.round(Math.max(0, Math.sin((t - 1500) / 95)) * 9)];
    case 'sneeze': return t < 650 ? [-Math.round(t / 160), 0] : [Math.round(5 * Math.max(0, 1 - (t - 650) / 350)), 0];
    case 'look': return [t < 500 ? -3 : t < 1000 ? 3 : t < 1300 ? -3 : 2, 0];
    case 'dj': case 'dance': return [Math.round(Math.sin(s * 12) * 5), -Math.round(Math.abs(Math.sin(s * 12)) * 4)];
    case 'fire': return t < 350 ? [-2, 0] : [Math.round(Math.sin(s * 40)), 0];
    default: return [0, -Math.round(Math.abs(Math.sin(s * 5)) * 5)];
  }
}

const HUES = ['#ff5ca8', '#5ce1e6', '#ffd23f', '#5fd38d', '#8f7bff'] as const;
/** Behind the body: light. `x`, `y`: its foot, on the canvas. */
export function behind(g: CanvasRenderingContext2D, k: KTrick, t: number, x: number, y: number): void {
  if (k === 'lights') {
    for (let n = 0; n < 6; n++) {
      const a = (n * Math.PI) / 3 + t / 420;
      g.globalAlpha = 0.42;
      g.fillStyle = HUES[n % 5]!;
      g.beginPath();
      g.moveTo(x, y - 13);
      g.lineTo(x + Math.cos(a) * 46, y - 13 + Math.sin(a) * 38);
      g.lineTo(x + Math.cos(a + 0.34) * 46, y - 13 + Math.sin(a + 0.34) * 38);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  if (k === 'king') {
    const r = 17 + Math.round(Math.sin(t / 160) * 2);
    g.globalAlpha = 0.5;
    g.fillStyle = '#ffd23f';
    for (let n = 0; n < 12; n++) {
      const a = (n * Math.PI) / 6 + t / 700;
      g.fillRect(Math.round(x + Math.cos(a) * r) - 2, Math.round(y - 13 + Math.sin(a) * r) - 2, 4, 4);
    }
    g.globalAlpha = 1;
  }
  if (k === 'look') {
    const s = t < 500 || (t >= 1000 && t < 1300) ? -1 : 1;
    g.globalAlpha = 0.4;
    g.fillStyle = '#fff3a6';
    g.beginPath();
    g.moveTo(x + s * 6, y - 15);
    g.lineTo(x + s * 58, y - 30);
    g.lineTo(x + s * 58, y + 4);
    g.fill();
    g.globalAlpha = 1;
  }
}
/** In front of it: sparks, bubbles, fire, coins. */
export function before(g: CanvasRenderingContext2D, k: KTrick, t: number, x: number, y: number): void {
  const px = (c: string, i: number, j: number, w = 2, h = w) => ((g.fillStyle = c), g.fillRect(Math.round(i), Math.round(j), w, h));
  if (k === 'doze' && t < 1500)
    for (let n = 0; n < 3; n++) {
      const a = t - n * 380;
      if (a < 0) continue;
      const i = x + 9 + a / 110, j = y - 24 - a / 60, s = 3 + n;
      px('#fff', i, j, s, 1), px('#fff', i, j + s - 1, s, 1);
      for (let m = 1; m < s - 1; m++) px('#fff', i + s - 1 - m, j + m, 1);
    }
  if (k === 'sneeze' && t > 650)
    for (let n = 0; n < 16; n++) {
      const a = (t - 650) / 850, d = (1 - (1 - a) ** 2) * (18 + (n % 4) * 9), w = ((n * 37) % 70) / 100 - 0.35;
      if (a < 1) px(n % 3 ? '#ffd23f' : '#fff', x + 10 + Math.cos(w) * d, y - 12 + Math.sin(w) * d + a * a * 8);
    }
  if (k === 'dj') {
    const turn = Math.floor(t / 90) % 4;
    px('#120a34', x - 10, y - 5, 20, 7), px('#3a2f7a', x - 9, y - 4, 18, 5), px('#120a34', x - 5, y - 6, 10, 6), px('#ff5ca8', x - 1, y - 4, 2);
    px('#5ce1e6', x - 4 + turn * 2, y - 5, 1);
  }
  if (k === 'dj' || k === 'dance')
    for (let n = 0; n < 3; n++) {
      const a = (t / 900 + n / 3) % 1;
      g.globalAlpha = 1 - a;
      g.drawImage(bit('note'), Math.round(x + (n - 1) * 15 - 5 + Math.sin(a * 6) * 3), Math.round(y - 26 - a * 20));
      g.globalAlpha = 1;
    }
  if (k === 'bubbles')
    for (let n = 0; n < 9; n++) {
      const a = (t - n * 130) / 1000;
      if (a < 0 || a > 1.15) continue;
      const i = Math.round(x + (((n * 47) % 40) - 20) * (0.5 + a) + Math.sin(a * 6 + n) * 3), j = Math.round(y - 14 - a * 30), r = 2 + (n % 3);
      if (a < 0.95) {
        px('#c9f4ff', i - r + 1, j - r, r * 2 - 2, 1), px('#c9f4ff', i - r + 1, j + r - 1, r * 2 - 2, 1), px('#c9f4ff', i - r, j - r + 1, 1, r * 2 - 2), px('#c9f4ff', i + r - 1, j - r + 1, 1, r * 2 - 2), px('#fff', i - r + 1, j - r + 1, 1);
      } else for (let m = 0; m < 5; m++) px(HUES[m]!, i + Math.cos(m * 1.26) * (a - 0.9) * 26, j + Math.sin(m * 1.26) * (a - 0.9) * 26);
    }
  if (k === 'fire' && t > 350 && t < 1500)
    for (let n = 0; n < 22; n++) {
      const a = (t / 420 + n / 22) % 1, d = a * 34;
      px(a < 0.3 ? '#fff3a6' : a < 0.6 ? '#ffb52e' : a < 0.85 ? '#ff5a2a' : '#7a2a2a', x + 9 + d, y - 10 + Math.sin(n * 2.4) * (2 + a * 8) - a * 4, a < 0.7 ? 3 : 2);
    }
  if (k === 'king')
    for (let n = 0; n < 11; n++) {
      const a = (t / 850 + n * 0.29) % 1, w = 2 + Math.round(Math.abs(Math.sin(t / 90 + n)) * 3);
      px('#a86400', x - 26 + n * 5.2 - w / 2 - 1, y - 46 + a * 44, w + 2, 6), px('#ffd23f', x - 26 + n * 5.2 - w / 2, y - 45 + a * 44, w, 4);
    }
}
