import { krazykAt, readKrazyk, trickOf, type KTrick } from '@krazy/economy';
import { BIT, bit, krazyk, plant, PLANT, walker, WALKER, type KrazykFace, type PixelLook, type PlantId } from '@krazy/ui';
import { ART, goodArt, PAINTS, type CampOne } from '../app/camp';
import { before, behind, faceAt, moveAt, trickTime } from './gardenTricks';

/*
 * The camp seen from close by: a tent, a fire, toys, and whoever is there. All of it on one small
 * canvas, three page pixels to each of its own. Nothing here knows of React; it is drawn sixty
 * times a second from what the screen keeps.
 */
export const Z = 3;
/** The ground begins this far down, and everyone stays on it. */
export const horizon = (h: number) => Math.round(h * 0.42);
export interface Actor extends CampOne {
  readonly name: string;
  /** Whose it is, when it is not mine. */
  readonly of: string | null;
  x: number;
  y: number;
  tx: number;
  ty: number;
  rest: number;
  glad: number;
  act: { readonly kind: KTrick; readonly at: number } | null;
  meal: { readonly snack: 'berry' | 'cookie' | 'pizza' | 'melon'; readonly at: number } | null;
  /** Behind which place, while hiding. */
  hid: number | null;
}
export interface Pass {
  from: { x: number; y: number };
  to: string;
  at: number;
  left: number;
}
export interface Spark {
  x: number;
  y: number;
  readonly at: number;
}
/** Where one can hide: the picture there, its foot, and how wide it is. */
export interface Nook {
  readonly id: PlantId;
  readonly x: number;
  readonly y: number;
}
export function nooks(w: number, h: number): readonly Nook[] {
  const g = horizon(h);
  return [
    { id: 'tent', x: 27, y: g + 20 },
    { id: 'tree', x: w - 18, y: g + 14 },
    { id: 'bush', x: 13, y: Math.round(h * 0.74) },
    { id: 'bench', x: w - 22, y: Math.round(h * 0.7) },
    { id: 'blossom', x: Math.round(w * 0.62), y: g + 6 },
    { id: 'bush', x: w - 14, y: h - 8 },
  ];
}
export const EATS = 1_900, FLIES = 620;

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
    // Trodden ground about the fire.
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
export const picture = (a: Pick<Actor, 'key' | 'shine' | 'form'>, face: KrazykFace = '') => {
  const k = readKrazyk(a.key)!;
  return krazyk(krazykAt(k.series, k.i), a.shine ? 'shine' : '', face, a.form);
};
export const trickFor = (key: string) => {
  const k = readKrazyk(key)!;
  return trickOf(k.series, k.i);
};

export interface Scene {
  readonly actors: readonly Actor[];
  readonly people: readonly { readonly look: PixelLook; readonly x: number; readonly y: number }[];
  readonly art: HTMLCanvasElement | null;
  readonly pass: Pass | null;
  readonly sparks: readonly Spark[];
  readonly chosen: string | null;
  readonly cheer: number;
  /** Rustled now: who looks there sees it move. */
  readonly shaken: { readonly i: number; readonly at: number } | null;
}
export function draw(g: CanvasRenderingContext2D, w: number, h: number, now: number, s: Scene, still: boolean): void {
  // Not laid out yet.
  if (w < 20 || h < 20) return;
  g.imageSmoothingEnabled = false;
  g.drawImage(backdrop(w, h, new Date().getHours()), 0, 0);
  const blink = (Math.floor(now / 260) % 2) as 0 | 1, list: { foot: number; draw(): void }[] = [];
  const shade = (x: number, y: number, r: number) => ((g.fillStyle = 'rgba(8,3,30,.3)'), g.fillRect(x - r, y - 2, r * 2, 3), g.fillRect(x - r + 2, y - 3, r * 2 - 4, 5));
  const all = nooks(w, h);
  all.forEach((n, i) => {
    const p = PLANT[n.id], move = s.shaken?.i === i && now - s.shaken.at < 420 ? Math.round(Math.sin(now / 28) * 2) : 0;
    list.push({ foot: n.y, draw: () => g.drawImage(plant(n.id, still ? 0 : ((Math.floor(now / 700) % 2) as 0 | 1)), Math.round(n.x - p.w / 2) + move, n.y - p.h) });
  });
  const fx = Math.round(w / 2), fy = Math.round(h * 0.6);
  list.push({
    foot: fy + 6,
    draw: () => {
      const glow = g.createRadialGradient(fx, fy, 2, fx, fy, 44);
      glow.addColorStop(0, `rgba(255,180,60,${blink ? 0.42 : 0.34})`), glow.addColorStop(1, 'rgba(255,180,60,0)');
      (g.fillStyle = glow), g.fillRect(fx - 44, fy - 44, 88, 88);
      g.drawImage(plant('fire', still ? 0 : blink), fx - 10, fy - 15);
    },
  });
  if (s.art) {
    const ex = Math.round(w * 0.35), ey = horizon(h) + 22;
    list.push({ foot: ey, draw: () => (g.drawImage(plant('easel'), ex, ey - 32), g.drawImage(s.art!, ex + 4, ey - 26)) });
  }
  for (const p of s.people) list.push({ foot: p.y, draw: () => (shade(p.x, p.y, 9), g.drawImage(walker(p.look, { foot: 0 }, now < s.cheer), p.x - WALKER.cx, p.y - WALKER.h)) });
  for (const a of s.actors) {
    const moving = Math.hypot(a.tx - a.x, a.ty - a.y) > 1, t = a.act ? now - a.act.at : 0, kind = a.act && t >= 0 && t < trickTime(a.act.kind) ? a.act.kind : null, glad = now < a.glad;
    const [mx, my] = still || !kind ? [0, 0] : moveAt(kind, t), hop = still || kind || a.meal ? 0 : Math.abs(Math.sin(moving ? now / 95 : glad ? now / 130 : 0)) * (glad && !moving ? 6 : 3);
    const face: KrazykFace = a.meal ? (Math.floor(now / 190) % 2 ? 'wow' : 'happy') : kind ? faceAt(kind, t) : glad ? 'happy' : (now + a.x * 41) % 4300 < 130 ? 'blink' : '';
    const X = Math.round(a.x), Y = Math.round(a.y);
    if (a.hid !== null) {
      // Only now and then a bit of it looks out.
      const n = all[a.hid]!, out = (now / 1000 + a.hid * 1.7) % 4.2 < 1 ? 7 : 1;
      const pic = picture({ ...a, form: 0 }, 'blink'), low = n.id === 'bush' ? 13 : n.id === 'bench' ? 10 : 0;
      list.push({ foot: n.y - 0.5, draw: () => g.drawImage(pic, 0, 0, pic.width, 28 - low, Math.round(n.x + PLANT[n.id].w / 2 - 28 + out + (n.id === 'bush' ? 9 : 0)), n.y - 28 + low, pic.width, 28 - low) });
      continue;
    }
    list.push({
      foot: Y,
      draw: () => {
        shade(X, Y, 9);
        if (s.chosen === a.key) (g.strokeStyle = '#ffd23f'), (g.lineWidth = 1), g.strokeRect(X - 13.5, Y - 3.5, 27, 6);
        if (kind && !still) behind(g, kind, t, X, Y);
        g.drawImage(picture(a, face), X - 14 + mx, Math.round(Y - 27 - hop + my));
        if (kind && !still) before(g, kind, t, X + mx, Y + my);
        if (a.meal) {
          const eaten = Math.min(BIT, Math.floor(((now - a.meal.at) / EATS) * 3.4) * 4);
          g.drawImage(bit(a.meal.snack), eaten, 0, BIT - eaten, BIT, X - 5 + eaten, Y - 14, BIT - eaten, BIT);
        }
        if (glad) g.drawImage(bit('heart'), X + 7, Y - 38 - (still ? 0 : Math.round((now / 60) % 8)));
      },
    });
  }
  list.sort((a, b) => a.foot - b.foot).forEach((x) => x.draw());
  const p = s.pass, to = p && s.actors.find((a) => a.key === p.to);
  if (p && to) {
    const a = Math.min(1, (now - p.at) / FLIES);
    g.drawImage(bit('ball'), Math.round(p.from.x + (to.x - p.from.x) * a) - 5, Math.round(p.from.y + (to.y - p.from.y) * a - 14 - Math.sin(a * Math.PI) * 30));
  }
  for (const x of s.sparks) {
    const a = (now - x.at) / 900;
    if (a < 1) (g.globalAlpha = 1 - a), g.drawImage(bit('heart'), Math.round(x.x) - 5, Math.round(x.y - a * 18) - 5), (g.globalAlpha = 1);
  }
}
