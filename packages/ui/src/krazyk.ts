/*
 * The Krazyks in pixels, 28 by 28: a body, a face, something on the head, limbs and a pattern,
 * each painted on its own, so faces can change. Light and the dark outline are added by the
 * painter, which is what makes them one family. Every picture is painted once and kept.
 */
export interface KrazykLook {
  readonly body: string;
  readonly c: string;
  readonly d: string;
  readonly eyes: string;
  readonly mouth: string;
  readonly top?: string;
  readonly limbs?: string;
  readonly mark?: string;
}
export type KrazykFace = '' | 'left' | 'right' | 'blink' | 'happy' | 'sad' | 'wow';
export type KrazykLight = '' | 'shadow' | 'shine';
/** What it grew into with whoever it is close to: 0 as it was caught, 1 a scarf, 2 grown up with a cape, 3 a ring of light, 4 a legend of its garden. */
export type KrazykForm = 0 | 1 | 2 | 3 | 4;
export const KRAZYK = 28;
const INK = '#150d3a', MID = 14;
type Grid = (string | null)[][];

const mix = (hex: string, to: string, k: number) => {
  const n = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [n(hex), n(to)];
  return `#${a!.map((x, i) => Math.round(x + (b![i]! - x) * k).toString(16).padStart(2, '0')).join('')}`;
};

/** Where things go on a body: the middle of the face, how far apart eyes sit, and its edges. */
interface Plan {
  readonly fy: number;
  readonly gap: number;
  readonly top: number;
  readonly foot: number;
  /** Half the width at the arms, and their height. */
  readonly side: number;
  readonly arm: number;
}
type In = (x: number, y: number) => boolean;
const oval = (cx: number, cy: number, rx: number, ry: number): In => (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
const rect = (x0: number, y0: number, w: number, h: number, r = 2): In => (x, y) => {
  if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false;
  const dx = Math.min(x - x0, x0 + w - 1 - x), dy = Math.min(y - y0, y0 + h - 1 - y);
  return dx + dy >= r;
};
const any = (...f: readonly In[]): In => (x, y) => f.some((g) => g(x, y));
const but = (a: In, b: In): In => (x, y) => a(x, y) && !b(x, y);
const polar = (cx: number, cy: number, r: (angle: number) => number): In => (x, y) => {
  const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
  return Math.hypot(dx, dy) <= r(Math.atan2(dy, dx));
};

const BODIES: Readonly<Record<string, { readonly is: In; readonly plan: Plan }>> = {
  blob: { is: oval(MID, 16, 8.5, 8), plan: { fy: 14, gap: 3, top: 8, foot: 23, side: 8, arm: 17 } },
  tall: { is: rect(8, 5, 12, 19, 4), plan: { fy: 11, gap: 3, top: 5, foot: 23, side: 6, arm: 16 } },
  wide: { is: oval(MID, 17, 11, 6.5), plan: { fy: 15, gap: 4, top: 11, foot: 23, side: 10, arm: 17 } },
  drop: { is: any(oval(MID, 17.5, 7.6, 6.6), (x, y) => y >= 5 && y < 16 && Math.abs(x + 0.5 - MID) <= 0.8 + (y - 5) * 0.62), plan: { fy: 16, gap: 3, top: 6, foot: 23, side: 7, arm: 18 } },
  egg: { is: any(oval(MID, 16.5, 7.8, 7.4), oval(MID, 13, 6.4, 7)), plan: { fy: 12, gap: 3, top: 6, foot: 23, side: 7, arm: 16 } },
  cube: { is: rect(6, 8, 16, 15, 1), plan: { fy: 13, gap: 4, top: 8, foot: 22, side: 8, arm: 16 } },
  bean: { is: any(oval(12.6, 11, 6.4, 6), oval(15.2, 18, 7, 6)), plan: { fy: 11, gap: 3, top: 5, foot: 23, side: 7, arm: 17 } },
  star: { is: polar(MID, 15, (a) => 6.8 + 3.6 * Math.max(0, Math.cos(5 * (a + Math.PI / 2))) ** 1.2), plan: { fy: 13, gap: 3, top: 5, foot: 22, side: 7, arm: 15 } },
  moon: { is: but(oval(13, 15, 9.5, 9.5), oval(21.5, 10.5, 6.6, 6.6)), plan: { fy: 14, gap: 2, top: 6, foot: 23, side: 8, arm: 18 } },
  cloud: { is: any(oval(9, 17, 5, 5), oval(19, 17, 5, 5), oval(12, 12.5, 5, 5), oval(17.5, 13, 4.4, 4.4), rect(8, 14, 12, 8, 1)), plan: { fy: 14, gap: 3, top: 8, foot: 21, side: 9, arm: 17 } },
  cone: { is: (x, y) => y >= 6 && y < 23 && Math.abs(x + 0.5 - MID) <= 1.6 + (y - 6) * 0.5, plan: { fy: 15, gap: 3, top: 6, foot: 23, side: 7, arm: 18 } },
  peanut: { is: any(oval(MID, 10.5, 6.6, 5.6), oval(MID, 18.5, 7.8, 5.4)), plan: { fy: 10, gap: 3, top: 5, foot: 23, side: 7, arm: 18 } },
  ring: { is: but(oval(MID, 14.5, 9.6, 9.4), oval(MID, 18.6, 2.6, 2.4)), plan: { fy: 10, gap: 3, top: 5, foot: 23, side: 9, arm: 15 } },
  flame: { is: any(oval(MID, 17.5, 7.8, 6.6), (x, y) => y >= 4 && y < 17 && x + 0.5 >= 8.6 + Math.abs(y - 12) * 0.35 && x + 0.5 <= 12 + (y - 4) * 0.6, (x, y) => y >= 8 && y < 17 && x >= 17 && x < 17 + (y - 7) * 0.5), plan: { fy: 15, gap: 3, top: 7, foot: 23, side: 7, arm: 18 } },
  spiky: { is: polar(MID, 15, (a) => 7.4 + 2.6 * (((a / (Math.PI * 2)) * 11 + 20) % 1 < 0.5 ? 1 : 0) * 0.9), plan: { fy: 13, gap: 3, top: 6, foot: 23, side: 8, arm: 16 } },
  puddle: { is: any(oval(MID, 20, 11.6, 4.6), oval(13, 15, 6.6, 6), oval(20, 17.6, 3, 2.6)), plan: { fy: 14, gap: 3, top: 9, foot: 24, side: 9, arm: 19 } },
  fluff: { is: polar(MID, 15, (a) => 8.6 + 1.3 * Math.sin(a * 9) + 0.7 * Math.sin(a * 5 + 1)), plan: { fy: 13, gap: 3, top: 6, foot: 23, side: 8, arm: 16 } },
  pepper: { is: any(oval(13.4, 12, 7.6, 6.4), oval(14.6, 17, 5.6, 5.4), oval(17, 21, 3.4, 2.8), oval(19.6, 22.6, 1.8, 1.2)), plan: { fy: 12, gap: 3, top: 6, foot: 22, side: 7, arm: 15 } },
  orb: { is: oval(MID, 15, 9.4, 9.4), plan: { fy: 14, gap: 3, top: 6, foot: 24, side: 9, arm: 16 } },
  bell: { is: any(oval(MID, 13, 6.6, 7.4), (x, y) => y >= 13 && y < 23 && Math.abs(x + 0.5 - MID) <= 6.4 + Math.max(0, y - 17) * 0.75), plan: { fy: 12, gap: 3, top: 6, foot: 23, side: 7, arm: 17 } },
};

function paint(k: KrazykLook, face: KrazykFace, form: KrazykForm): Grid {
  const g: Grid = Array.from({ length: KRAZYK }, () => Array<string | null>(KRAZYK).fill(null));
  const { is, plan } = BODIES[k.body] ?? BODIES.blob!;
  const { c, d } = k;
  const dark = mix(c, INK, 0.32), light = mix(c, '#ffffff', 0.42);
  const bright = parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11;
  /** Lines of the face: dark on most, pale on the darkest. */
  const line = bright < 62 ? mix(d, '#ffffff', 0.3) : INK;
  const dot = (x: number, y: number, col: string | null) => {
    if (y >= 0 && y < KRAZYK && x >= 0 && x < KRAZYK) g[y]![x] = col;
  };
  const box = (x: number, y: number, w: number, h: number, col: string | null) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, col);
  };
  const fill = (f: In, col: string) => {
    for (let y = 0; y < KRAZYK; y++) for (let x = 0; x < KRAZYK; x++) if (f(x, y)) dot(x, y, col);
  };
  /** The same on the left and on the right: `x` counts from the middle outward. */
  const both = (x: number, y: number, w: number, h: number, col: string) => (box(MID + x, y, w, h, col), box(MID - x - w, y, w, h, col));
  const { fy, gap, top, foot, side, arm } = plan;

  /** Its dress goes with it: the second colour, or gold where the two are too alike. */
  const far = [1, 3, 5].reduce((n, i) => n + Math.abs(parseInt(c.slice(i, i + 2), 16) - parseInt(d.slice(i, i + 2), 16)), 0), cloth = far > 190 ? d : '#ffd23f', fold = mix(cloth, INK, 0.3);

  /* ---- behind the body ---- */
  if (form >= 2) for (let y = arm - 5; y <= foot + 1; y++) {
    const w = Math.min(13, side + 1 + Math.floor((y - arm + 5) * 0.45));
    both(0, y, w, 1, y > foot - 1 ? fold : cloth), dot(MID + w - 1, y, fold), dot(MID - w, y, fold);
  }
  if (k.limbs === 'wings') for (let i = 0; i < 5; i++) both(side - 1, arm - 5 + i, 6 - Math.abs(i - 1), 1, i % 2 ? d : mix(d, INK, 0.18));
  if (k.limbs === 'tail') [[side, foot - 2, 3], [side + 2, foot - 4, 3], [side + 3, foot - 6, 2], [side + 2, foot - 8, 3]].forEach(([x, y, w], i) => box(MID + x!, y!, w!, 2, i === 3 ? d : c));
  if (k.limbs === 'tentacles') [-6, -2, 2, 6].forEach((x, i) => (box(MID + x - 1, foot - 3, 3, 5, c), box(MID + x + (i % 2 ? 1 : -2), foot + 1, 2, 2, c), dot(MID + x, foot, d)));

  /* ---- the body, lit from the top left ---- */
  fill(is, c);
  for (let y = 0; y < KRAZYK; y++)
    for (let x = 0; x < KRAZYK; x++) {
      if (!is(x, y)) continue;
      if (!is(x + 1, y + 1) || !is(x, y + 2)) dot(x, y, dark);
      else if (!is(x - 1, y - 1) && y < 17) dot(x, y, light);
    }

  /* ---- the pattern ---- */
  const on = (x: number, y: number, col: string) => is(x, y) && is(x + 1, y + 1) && is(x - 1, y - 1) && dot(x, y, col);
  const each = (f: (x: number, y: number) => string | null) => {
    for (let y = 0; y < KRAZYK; y++) for (let x = 0; x < KRAZYK; x++) {
      const col = f(x, y);
      if (col) on(x, y, col);
    }
  };
  const soft = mix(d, c, 0.25);
  if (k.mark === 'belly') each((x, y) => (oval(MID, foot - 3, side - 3, 5)(x, y) && y > fy + 3 ? d : null));
  if (k.mark === 'spots') each((x, y) => (y > fy + 3 || y < fy - 3 || Math.abs(x - 13.5) > gap + 3 ? ([[8, 18], [19, 19], [13, 21], [9, 9], [18, 8]].some(([a, b]) => oval(a! + 0.5, b! + 0.5, 1.7, 1.5)(x, y)) ? soft : null) : null));
  if (k.mark === 'stripes') each((x, y) => ((y > fy + 4 && y % 3 === 0) || (y < fy - 3 && y % 3 === 0) ? soft : null));
  if (k.mark === 'patch') each((x, y) => (x > 14 && x < 21 && y > fy - 4 && y < fy + 4 ? soft : null));
  if (k.mark === 'stitch') (both(2, foot - 4, 1, 1, line), [0, 1, 2, 3, 4].forEach((i) => (dot(MID - 5 + i * 2, foot - 3, line), i % 2 && dot(MID - 5 + i * 2, foot - 4, line))));
  if (k.mark === 'stars') [[9, foot - 4], [18, foot - 5], [14, foot - 2]].forEach(([x, y]) => (on(x!, y!, d), on(x! - 1, y!, soft), on(x! + 1, y!, soft), on(x!, y! - 1, soft), on(x!, y! + 1, soft)));
  if (k.mark === 'rings') each((x, y) => {
    const r = Math.hypot(x + 0.5 - MID, (y + 0.5 - foot + 4) * 1.2);
    return y > fy + 3 && (r < 1.4 || (r > 2.7 && r < 3.9)) ? soft : null;
  });

  if (k.mark === 'glass') {
    // Thin and full of light: a pale rim, a hollow middle and stars floating in it.
    each((x, y) => (oval(MID, 15, 7.8, 7.8)(x, y) ? mix(c, '#5a7be0', 0.42) : null));
    [[9, 20, '#ffd23f'], [18, 21, '#ff9ecb'], [13, 21, '#ffffff'], [20, 11, '#ffd23f'], [16, 8, '#ffffff'], [7, 14, '#ff9ecb']].forEach(([x, y, col]) => (on(+x!, +y!, String(col)), [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => on(+x! + i!, +y! + j!, mix(String(col), '#5a7be0', 0.45)))));
    box(8, 9, 3, 2, '#ffffff'), box(7, 11, 2, 2, '#ffffff');
  }

  /* ---- limbs in front ---- */
  if (k.limbs === 'pillow') (both(2, foot - 1, 4, 3, c), both(2, foot + 1, 4, 1, dark), box(MID + 3, foot - 8, 9, 7, d), box(MID + 4, foot - 9, 7, 9, d), box(MID + 4, foot - 3, 8, 2, mix(d, '#8f9bd9', 0.4)), box(MID + 6, foot - 6, 2, 2, '#ffd23f'), box(MID + 2, foot - 5, 3, 2, c));
  if (k.limbs === 'point') (box(MID + side - 1, arm - 1, 4, 2, c), box(MID + side + 3, arm - 1, 3, 1, c), box(MID + side + 2, arm - 2, 2, 3, c), box(MID - side - 2, arm + 1, 3, 3, c), both(1, foot, 3, 2, dark));
  if (k.limbs === 'feet') (both(2, foot - 1, 4, 3, c), both(2, foot + 1, 4, 1, dark));
  if (k.limbs === 'boots') (both(2, foot - 1, 3, 2, dark), both(2, foot, 5, 3, d), both(2, foot + 2, 5, 1, mix(d, INK, 0.35)));
  if (k.limbs === 'wheels') (both(3, foot - 1, 5, 5, INK), both(4, foot, 3, 3, d), both(5, foot + 1, 1, 1, INK));
  if (k.limbs === 'up') (both(side, arm - 3, 2, 4, c), both(side + 1, arm - 6, 2, 4, c), both(side + 1, arm - 7, 2, 1, d), both(2, foot, 3, 2, dark));
  if (k.limbs === 'down') (both(side - 1, arm - 1, 3, 5, c), both(side, arm + 4, 2, 1, dark), both(2, foot, 3, 2, dark));
  if (k.limbs === 'long') (both(side - 1, arm - 2, 3, 2, c), both(side + 1, arm - 1, 2, 8, c), both(side + 1, arm + 6, 3, 2, d), both(3, foot - 1, 2, 4, dark));
  if (k.limbs === 'pincers') (both(side - 1, arm, 3, 2, c), both(side + 1, arm - 4, 4, 4, d), both(side + 2, arm - 4, 2, 2, INK), both(side + 1, arm - 1, 4, 1, mix(d, INK, 0.25)), both(2, foot, 3, 2, dark));

  /* ---- on the head ---- */
  switch (k.top) {
    case 'horns': both(gap, top - 1, 3, 3, d), both(gap + 1, top - 3, 2, 2, d), both(gap + 2, top - 4, 1, 1, '#ffffff'); break;
    case 'horn': box(MID - 2, top - 1, 4, 2, d), box(MID - 1, top - 4, 3, 3, d), box(MID, top - 5, 1, 1, '#ffffff'), box(MID - 1, top - 2, 3, 1, mix(d, INK, 0.25)); break;
    case 'antenna': box(MID - 1, top - 3, 1, 4, dark), box(MID - 2, top - 5, 3, 3, d), dot(MID - 2, top - 5, '#ffffff'); break;
    case 'sprout': box(MID - 1, top - 2, 1, 3, '#2f7a3a'), box(MID, top - 4, 4, 2, '#5fd38d'), box(MID - 5, top - 3, 4, 2, '#8fe07a'); break;
    case 'tuft': [[-3, 2], [-1, 4], [1, 3], [3, 2]].forEach(([x, h]) => box(MID + x! - 1, top - h! + 1, 2, h! + 1, dark)); break;
    case 'flaps': both(side - 2, top, 4, 3, dark), both(side, top + 2, 3, 7, c), both(side + 1, top + 3, 1, 5, d); break;
    case 'fin': [[-3, 1], [-2, 3], [0, 4], [2, 3], [4, 2]].forEach(([x, h]) => box(MID + x! - 1, top - h! + 1, 2, h! + 1, d)); break;
    case 'spikes': [-5, -2, 1, 4].forEach((x) => (box(MID + x - 1, top - 1 + Math.floor(Math.abs(x + 0.5) / 3), 3, 3, d), dot(MID + x, top - 2 + Math.floor(Math.abs(x + 0.5) / 3), d))); break;
    case 'curl': box(MID - 1, top - 2, 2, 4, dark), box(MID, top - 4, 4, 2, dark), box(MID + 3, top - 3, 2, 3, dark), box(MID + 1, top - 1, 2, 1, dark); break;
    case 'bolt': box(MID, top - 5, 3, 2, '#ffe14a'), box(MID - 1, top - 3, 3, 2, '#ffe14a'), box(MID - 2, top - 1, 5, 1, '#ffb52e'), box(MID, top, 2, 2, '#ffb52e'); break;
    case 'antlers': both(2, top - 3, 1, 5, '#b07a4a'), both(3, top - 2, 3, 1, '#b07a4a'), both(5, top - 5, 1, 4, '#b07a4a'), both(1, top - 5, 1, 3, '#b07a4a'); break;
    case 'candle': box(MID - 1, top - 3, 3, 5, '#fff3e0'), box(MID - 1, top, 3, 1, '#ffb8d0'), box(MID, top - 6, 1, 3, '#ff8a3d'), box(MID - 1, top - 5, 3, 1, '#ffe14a'); break;
    case 'crown': box(MID - 5, top - 1, 10, 3, '#ffd23f'), [-5, -2, 1, 4].forEach((x) => (box(MID + x, top - 3, 1, 2, '#ffd23f'), dot(MID + x, top - 4, '#fff3a6'))), box(MID - 5, top + 1, 10, 1, '#c98a00'), box(MID - 1, top - 1, 2, 2, '#ff4fa3'); break;
    case 'cap': box(MID - 5, top - 1, 10, 3, d), box(MID - 4, top - 3, 8, 2, d), box(MID + 3, top + 1, 6, 1, mix(d, INK, 0.3)), box(MID - 1, top - 4, 2, 1, mix(d, INK, 0.3)); break;
    case 'drip': box(MID - 5, top, 10, 2, d), box(MID - 5, top + 2, 2, 3, d), box(MID, top + 2, 1, 2, d), box(MID + 3, top + 2, 2, 4, d), box(MID - 3, top - 1, 6, 1, mix(d, '#ffffff', 0.5)); break;
    case 'stem': box(MID - 3, top - 1, 7, 2, '#2f7a3a'), box(MID, top - 3, 2, 3, '#2f7a3a'), box(MID + 1, top - 5, 3, 2, '#2f7a3a'), box(MID - 4, top + 1, 2, 1, '#2f7a3a'), box(MID + 3, top + 1, 2, 1, '#2f7a3a'), box(MID - 2, top - 1, 3, 1, '#5fd38d'); break;
    case 'phones': box(MID - side, top - 3, side * 2, 2, INK), both(side - 2, top - 3, 2, 5, INK), both(side - 1, fy - 3, 4, 7, d), both(side + 1, fy - 2, 1, 5, mix(d, INK, 0.35)), box(MID - side + 2, top - 3, 4, 1, '#8f9bd9'); break;
    case 'tiara': box(MID - 5, top, 10, 2, d), [-5, -3, 0, 3, 5].forEach((x, i) => box(MID + x - (i > 2 ? 1 : 0), top - 2 - (i === 2 ? 2 : i % 2), 1, 3 + (i === 2 ? 2 : i % 2), d)), box(MID - 1, top - 5, 2, 2, '#ffffff'), box(MID - 1, top, 2, 1, '#ffd23f'); break;
    case 'halo': box(MID - 6, 0, 12, 1, '#fff3a6'), box(MID - 7, 1, 2, 1, '#fff3a6'), box(MID + 5, 1, 2, 1, '#fff3a6'), box(MID - 5, top, 10, 2, '#ff8a1f'), [-5, -2, 1, 4].forEach((x) => box(MID + x, top - 2, 1, 2, '#ff8a1f')), box(MID - 1, top, 2, 2, '#5ce1e6'); break;
    case 'bow': both(1, top - 3, 4, 5, '#ff4fa3'), both(1, top - 1, 1, 1, '#c01f78'), box(MID - 1, top - 2, 2, 3, '#ffd23f'); break;
  }

  /* ---- the face ---- */
  const white = '#ffffff';
  const shut = face === 'blink', joy = face === 'happy', low = face === 'sad' ? 1 : 0;
  /** One eye with its white. Closed it is a line; glad, an arch. */
  const eye = (x: number, y: number, w: number, h: number, px0 = 0, py = 0) => {
    const px = face === 'left' ? -1 - (w > 5 ? 1 : 0) : face === 'right' ? 1 + (w > 5 ? 1 : 0) : px0;
    if (shut) return box(x, y + Math.floor(h / 2), w, 1, line);
    if (joy) return box(x + 1, y + 1, w - 2, 1, line), dot(x, y + 2, line), dot(x + w - 1, y + 2, line);
    box(x, y, w, h, white);
    if (w > 3) [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]].forEach(([a, b]) => dot(a!, b!, mix(c, white, 0.45)));
    const s = Math.max(1, Math.floor(w / 2)), wide = face === 'wow' ? 1 : s;
    box(x + Math.floor((w - wide) / 2) + px, y + Math.floor((h - s) / 2) + py + low, wide, face === 'wow' ? 1 : s, INK);
    if (s > 1 && face !== 'wow') dot(x + Math.floor((w - s) / 2) + px, y + Math.floor((h - s) / 2) + py + low, '#cfe0ff');
  };
  const pair = (w: number, h: number, dx = 0, dy = 0) => (eye(MID - gap - Math.ceil(w / 2), fy - Math.floor(h / 2), w, h, dx, dy), eye(MID + gap - Math.floor(w / 2), fy - Math.floor(h / 2), w, h, -dx, dy));
  const bead = (x: number, y: number) => (shut || joy ? box(x - (joy ? 1 : 0), y + 1, joy ? 3 : 2, 1, line) : (box(x, y, 2, 2 + (face === 'wow' ? 1 : 0), line), bright >= 62 && dot(x, y, white)));
  switch (k.eyes) {
    case 'one': eye(MID - 3, fy - 3, 6, 6); break;
    case 'giant': eye(MID - 5, fy - 4, 10, 9); break;
    case 'three': eye(MID - gap - 3, fy - 1, 4, 4), eye(MID + gap - 1, fy - 1, 4, 4), eye(MID - 2, fy - 5, 4, 4); break;
    case 'stalks': both(gap - 1, top - 3, 1, fy - top + 2, dark), eye(MID - gap - 2, top - 6, 4, 4, 1), eye(MID + gap - 2, top - 6, 4, 4, -1); break;
    case 'sleepy': shut || joy || face === 'wow' ? pair(4, 4) : (pair(4, 4, 0, 1), box(MID - gap - 2, fy - 2, 4, 2, dark), box(MID + gap - 2, fy - 2, 4, 2, dark)); break;
    case 'cross': pair(4, 4, 1), !joy && (box(MID - gap - 2, fy - 3, 2, 1, line), box(MID - gap, fy - 2, 2, 1, line), box(MID + gap, fy - 3, 2, 1, line), box(MID + gap - 2, fy - 2, 2, 1, line)); break;
    case 'wide': pair(5, 5); break;
    case 'googly': eye(MID - gap - 3, fy - 3, 5, 5, -1, 1), eye(MID + gap - 1, fy - 2, 4, 4, 1, -1); break;
    case 'dots': bead(MID - gap - 1, fy - 1), bead(MID + gap - 1, fy - 1); break;
    case 'wink': eye(MID - gap - 3, fy - 2, 5, 5), joy ? eye(MID + gap - 1, fy - 2, 4, 4) : (box(MID + gap - 1, fy, 4, 1, line), dot(MID + gap - 2, fy - 1, line)); break;
    case 'many': eye(MID - gap - 3, fy - 2, 4, 4), eye(MID + gap - 1, fy - 2, 4, 4), eye(MID - 1, fy - 4, 3, 3), eye(MID - gap - 4, fy - 5, 2, 2), eye(MID + gap + 2, fy - 5, 2, 2); break;
    case 'visor': box(MID - gap - 3, fy - 2, gap * 2 + 6, 4, INK), shut ? box(MID - gap - 1, fy, gap * 2 + 2, 1, '#5ce1e6') : both(gap - 2, fy - 1, 3, joy || low ? 1 : 2, '#5ce1e6'), dot(MID - gap - 2, fy - 2, white); break;
    default: pair(4, 4);
  }
  const my = fy + 4;
  const cheeks = () => bright >= 62 && both(gap + 2, my - 1, 2, 1, mix(c, '#ff4f8b', 0.45));
  if (joy && k.mouth !== 'none') (box(MID - 3, my - 1, 6, 1, line), box(MID - 2, my, 4, 2, line), box(MID - 1, my + 1, 2, 1, '#ff6b8b'), cheeks());
  else if (face === 'sad' && k.mouth !== 'none') (box(MID - 2, my, 4, 1, line), dot(MID - 3, my + 1, line), dot(MID + 2, my + 1, line));
  else if (face === 'wow' && k.mouth !== 'none') (box(MID - 2, my - 1, 4, 4, line), box(MID - 1, my + 1, 2, 1, '#ff6b8b'));
  else
    switch (k.mouth) {
      case 'smile': dot(MID - 3, my - 1, line), dot(MID + 2, my - 1, line), box(MID - 2, my, 4, 1, line), cheeks(); break;
      case 'fang': box(MID - 3, my, 6, 1, line), dot(MID - 2, my + 1, white), dot(MID + 1, my + 1, white); break;
      case 'teeth': box(MID - 4, my - 1, 8, 4, line), [-3, -1, 1].forEach((x) => box(MID + x, my - 1, 1, 1, white)), [-2, 0, 2].forEach((x) => box(MID + x, my + 2, 1, 1, white)); break;
      case 'tongue': box(MID - 3, my, 6, 1, line), box(MID, my + 1, 2, 2, '#ff6b8b'), cheeks(); break;
      case 'o': box(MID - 1, my - 1, 3, 3, line), dot(MID, my + 1, '#ff6b8b'); break;
      case 'zig': [0, 1, 2, 3, 4, 5].forEach((i) => dot(MID - 3 + i, my + (i % 2), line)); break;
      case 'flat': box(MID - 2, my, 5, 1, line); break;
      case 'grin': box(MID - 4, my - 1, 8, 1, line), box(MID - 3, my, 6, 2, white), box(MID - 3, my + 2, 6, 1, line), dot(MID - 4, my, line), dot(MID + 3, my, line), dot(MID - 1, my, '#c9d3f0'), dot(MID - 1, my + 1, '#c9d3f0'), dot(MID + 1, my, '#c9d3f0'), dot(MID + 1, my + 1, '#c9d3f0'), dot(MID - 4, my + 1, line), dot(MID + 3, my + 1, line); break;
      case 'whistle': box(MID + 1, my, 2, 2, line), dot(MID + 4, my - 1, line); break;
      case 'tache': box(MID - 4, my - 1, 4, 2, INK), box(MID, my - 1, 4, 2, INK), dot(MID - 5, my - 2, INK), dot(MID + 4, my - 2, INK), box(MID - 1, my + 2, 2, 1, line); break;
    }
  if (k.mark === 'freckles') both(gap + 1, fy + 3, 1, 1, d), both(gap + 3, fy + 2, 1, 1, d), both(gap + 2, fy + 4, 1, 1, d);

  if (form >= 1) {
    // A scarf under the chin, and its end over one shoulder.
    const at = Math.min(foot - 3, fy + 6);
    for (let y = at; y < at + 2; y++) for (let x = 0; x < KRAZYK; x++) if (is(x, y)) dot(x, y, y === at ? cloth : fold);
    box(MID + 3, at + 2, 3, 3, cloth), box(MID + 3, at + 4, 3, 1, fold);
    if (form >= 2) box(MID - 2, at, 3, 3, '#ffd23f'), dot(MID - 1, at + 1, '#ffffff');
  }

  // One dark line around it all; pale outside a very dark one, so it is seen at night.
  const out = g.map((r) => [...r]);
  for (let y = 0; y < KRAZYK; y++) for (let x = 0; x < KRAZYK; x++) if (!g[y]![x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => g[y + j!]?.[x + i!])) out[y]![x] = bright < 62 ? '#5b4aa8' : INK;
  if (form >= 3)
    for (let y = 0; y < KRAZYK; y++) for (let x = 0; x < KRAZYK; x++) {
      if (out[y]![x]) continue;
      const dx = x + 0.5 - MID, dy = y + 0.5 - MID, r = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) / (Math.PI * 2)) * 16 + 16;
      if (r > 12.6 && r < 13.9 && (form === 4 || a % 2 < 1.2)) out[y]![x] = Math.floor(a) % 2 ? '#fff3a6' : '#ffd23f';
    }
  if (form === 4) for (const [x, y] of [[2, 3], [25, 3], [2, 23], [25, 23]] as const) [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => (out[y + j!]![x + i!] = i || j ? '#ffd23f' : '#ffffff'));
  return out;
}

const drawn = new Map<string, HTMLCanvasElement>(), urls = new Map<string, string>();
const keyOf = (k: KrazykLook, light: string, face: string, form: number) => [k.body, k.c, k.d, k.eyes, k.mouth, k.top, k.limbs, k.mark, light, face, form].join();
/** `shadow`: only its shape, for one not met yet. `shine`: in gold light. `face`: how it feels right now. */
export function krazyk(k: KrazykLook, light: KrazykLight = '', face: KrazykFace = '', form: KrazykForm = 0): HTMLCanvasElement {
  const key = keyOf(k, light, face, form), had = drawn.get(key);
  if (had) return had;
  const el = document.createElement('canvas');
  el.width = el.height = KRAZYK;
  const ctx = el.getContext('2d');
  paint(k, face, form).forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c || !ctx) return;
      ctx.fillStyle = light === 'shadow' ? '#5c48bd' : light === 'shine' && c !== INK ? mix(c, (x + y) % 9 < 2 ? '#ffffff' : '#ffd23f', (x + y) % 9 < 2 ? 0.75 : 0.38) : c;
      ctx.fillRect(x, y, 1, 1);
    }),
  );
  drawn.set(key, el);
  return el;
}
export function krazykUrl(k: KrazykLook, light: KrazykLight = '', face: KrazykFace = '', form: KrazykForm = 0): string {
  const key = keyOf(k, light, face, form);
  if (!urls.has(key)) urls.set(key, krazyk(k, light, face, form).toDataURL());
  return urls.get(key)!;
}

/* ---------- the box each comes in ---------- */

const boxes = new Map<string, HTMLCanvasElement>();
/** A closed box in the colours of its series, with a question on it; the legendary one's is gold. `open`: its lid is off. */
export function krazyBox(color: string, open = false): HTMLCanvasElement {
  const key = `${color}${open}`, had = boxes.get(key);
  if (had) return had;
  const el = document.createElement('canvas');
  el.width = el.height = KRAZYK;
  const ctx = el.getContext('2d');
  if (!ctx) return el;
  const box = (x: number, y: number, w: number, h: number, c: string) => ((ctx.fillStyle = c), ctx.fillRect(x, y, w, h));
  const dark = mix(color, INK, 0.38), light = mix(color, '#ffffff', 0.45);
  box(3, 9, 22, 17, INK), box(4, 10, 20, 15, color), box(18, 10, 6, 15, dark), box(4, 10, 2, 14, light), box(4, 23, 20, 2, dark);
  if (open) (box(4, 8, 20, 4, INK), box(5, 9, 18, 2, '#fff8d6'));
  else {
    box(1, 4, 26, 8, INK), box(2, 5, 24, 6, mix(color, '#ffffff', 0.16)), box(2, 5, 24, 1, light), box(20, 6, 6, 5, dark), box(2, 10, 24, 1, dark);
    // A little window of stars on the lid.
    box(6, 7, 2, 2, '#ffd23f'), box(21, 7, 2, 2, '#ffd23f');
  }
  // The question mark.
  box(10, 13, 8, 10, '#ffffff'), box(10, 13, 1, 1, color), box(17, 13, 1, 1, dark), box(10, 22, 1, 1, color), box(17, 22, 1, 1, dark);
  [[12, 14, 4, 1], [15, 15, 1, 2], [13, 17, 2, 1], [13, 18, 1, 1], [13, 20, 1, 1], [12, 15, 1, 1]].forEach(([x, y, w, h]) => box(x!, y!, w!, h!, '#d1268b'));
  boxes.set(key, el);
  return el;
}
/** The lid by itself, to fly off. */
export function krazyLid(color: string): HTMLCanvasElement {
  const key = `${color}lid`, had = boxes.get(key);
  if (had) return had;
  const el = document.createElement('canvas');
  el.width = el.height = KRAZYK;
  el.getContext('2d')?.drawImage(krazyBox(color), 0, 0, 28, 12, 0, 0, 28, 12);
  boxes.set(key, el);
  return el;
}
const boxUrls = new Map<string, string>();
export function krazyBoxUrl(color: string, part: 'closed' | 'open' | 'lid' = 'closed'): string {
  const key = `${color}${part}`;
  if (!boxUrls.has(key)) boxUrls.set(key, (part === 'lid' ? krazyLid(color) : krazyBox(color, part === 'open')).toDataURL());
  return boxUrls.get(key)!;
}
