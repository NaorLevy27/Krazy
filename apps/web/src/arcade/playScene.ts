import { krazykAt, readKrazyk } from '@krazy/economy';
import { krazyk, type KrazykFace } from '@krazy/ui';
import { ART, goodArt, PAINTS, type CampOne } from '../app/camp';

/* The ground the little games are played on: three page pixels to each of its own. */
export const Z = 3;
/** The ground begins this far down, and everyone stays on it. */
export const horizon = (h: number) => Math.round(h * 0.42);
let sky: { key: string; el: HTMLCanvasElement } | null = null;
/** Sky by the hour, hills, and grass. */
export function backdrop(w: number, h: number, hour: number): HTMLCanvasElement {
  const night = hour < 6 || hour >= 19, dusk = !night && (hour >= 17 || hour < 7), key = `${w}:${h}:${night}:${dusk}`;
  if (sky?.key === key) return sky.el;
  const el = document.createElement('canvas'), g = el.getContext('2d'), top = horizon(h);
  (el.width = w), (el.height = h);
  if (g) {
    const r = (x: number, y: number, a: number, b: number, c: string) => ((g.fillStyle = c), g.fillRect(x, y, a, b));
    const tones = night ? ['#130b3f', '#1b1157', '#2a1a78', '#3d2797'] : dusk ? ['#4b2bb8', '#8a3fc0', '#e0609f', '#ff9d6b'] : ['#3f8be0', '#5aa9ee', '#83c6f6', '#b4e2fb'];
    tones.forEach((c, i) => r(0, Math.floor((top * i) / 4), w, Math.ceil(top / 4) + 1, c));
    if (night) for (let i = 0; i < 26; i++) r((i * 47) % w, (i * 29) % Math.max(1, top - 12), i % 5 ? 1 : 2, i % 5 ? 1 : 2, '#fff3a6');
    r(w - 26, 10, 12, 12, night ? '#fff3d6' : '#ffe14a'), r(w - 28, 12, 16, 8, night ? '#fff3d6' : '#ffe14a');
    if (night) r(w - 24, 9, 8, 9, tones[0]!);
    else for (const [x, y] of [[14, 12], [Math.round(w / 2), 24]] as const) r(x, y, 20, 5, '#ffffff'), r(x + 4, y - 3, 11, 3, '#ffffff');
    for (let x = 0; x < w; x++) {
      const a = Math.round(9 + Math.sin(x / 13) * 5 + Math.sin(x / 5) * 1.5), b = Math.round(5 + Math.sin(x / 19 + 2) * 4);
      r(x, top - a, 1, a, night ? '#1a4a47' : '#2f8f6a'), r(x, top - b, 1, b, night ? '#17553f' : '#2c8a5c');
    }
    r(0, top, w, h - top, night ? '#1d6a48' : '#37a06a');
    for (let i = 0; i < (w * (h - top)) / 26; i++) r((i * 61) % w, top + ((i * 37) % (h - top)), 2, 1, i % 3 ? (night ? '#1a5f41' : '#2f9160') : night ? '#2a8a5c' : '#5fc48c');
    // Trodden ground in the middle.
    const fx = Math.round(w / 2), fy = Math.round(h * 0.6);
    for (let y = -13; y <= 13; y++) {
      const half = Math.round(34 * Math.sqrt(1 - (y * y) / 182));
      r(fx - half, fy + y, half * 2, 1, night ? '#7a5a3c' : '#c79a62');
    }
  }
  sky = { key, el };
  return el;
}
export function painted(art: string): HTMLCanvasElement {
  const el = document.createElement('canvas'), g = el.getContext('2d');
  el.width = el.height = ART;
  if (g && goodArt(art)) [...art].forEach((c, i) => ((g.fillStyle = PAINTS[c.charCodeAt(0) - 97]!), g.fillRect(i % ART, Math.floor(i / ART), 1, 1)));
  return el;
}
export const picture = (a: CampOne, face: KrazykFace = '') => {
  const k = readKrazyk(a.key)!;
  return krazyk(krazykAt(k.series, k.i), a.shine ? 'shine' : '', face, a.form);
};
