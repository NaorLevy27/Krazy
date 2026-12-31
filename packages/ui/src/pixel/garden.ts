import { HALL_TILE as T } from './arcade';
import { INK, sheet, type Draw } from './sheet';

/*
 * The garden the Krazyks live in, from above: grass, paths, a pond, and what grows and stands
 * there. One art pixel to a canvas pixel, two frames each, like the hall.
 */
const GRASS = ['#2c8a5c', '#298355', '#37996a', '#1f6d47'] as const;

export type PlantId = 'tree' | 'blossom' | 'bush' | 'lamp' | 'bench' | 'shroom' | 'fountain' | 'arch' | 'bookcase' | 'tent' | 'fire' | 'easel';
export const PLANT: Readonly<Record<PlantId, { readonly w: number; readonly h: number }>> = {
  tree: { w: 36, h: 46 },
  blossom: { w: 36, h: 46 },
  bush: { w: 18, h: 15 },
  lamp: { w: 10, h: 38 },
  bench: { w: 32, h: 18 },
  shroom: { w: 14, h: 14 },
  fountain: { w: 48, h: 44 },
  arch: { w: 64, h: 46 },
  bookcase: { w: 160, h: 88 },
  tent: { w: 48, h: 36 },
  fire: { w: 20, h: 22 },
  easel: { w: 24, h: 32 },
};

const blob = (r: Draw, cx: number, cy: number, rx: number, ry: number, c: string) => {
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry + 0.5)));
    r(cx - half, cy + y, half * 2, 1, c);
  }
};
const crown = (r: Draw, dark: string, mid: string, light: string, dots: string | null, f: number) => {
  r(14, 28, 8, 18, INK), r(15, 28, 6, 17, '#8a5a34'), r(19, 28, 2, 17, '#66401f');
  blob(r, 18, 17, 17, 16, INK), blob(r, 18, 17, 16, 15, dark), blob(r, 17, 14, 14, 11, mid), blob(r, 13, 9, 7, 5, light);
  if (dots) for (const [x, y] of [[7, 12], [14, 7], [22, 10], [27, 17], [11, 20], [19, 24], [25, 25], [18, 16]] as const) r(x + ((x + f) % 2), y, 3, 3, dots), r(x + ((x + f) % 2), y, 1, 1, '#fff');
};
const PAINT: Readonly<Record<PlantId, (r: Draw, f: number) => void>> = {
  tree: (r, f) => crown(r, '#1d6a48', '#2f9a63', '#66d08d', null, f),
  blossom: (r, f) => crown(r, '#8f2f78', '#d1559f', '#ff9fd0', '#ffd9ec', f),
  bush(r) {
    blob(r, 9, 8, 9, 7, INK), blob(r, 9, 8, 8, 6, '#1d6a48'), blob(r, 8, 6, 6, 4, '#3fae72'), r(4, 5, 2, 2, '#ffd23f'), r(11, 8, 2, 2, '#ff7dbd'), r(8, 3, 2, 2, '#fff');
  },
  lamp(r) {
    r(3, 10, 4, 28, INK), r(4, 10, 2, 27, '#8f7bf0'), r(1, 34, 8, 4, INK), r(2, 35, 6, 2, '#5c48bd');
    r(0, 0, 10, 12, INK), r(1, 2, 8, 9, '#ffd23f'), r(2, 3, 4, 5, '#fff3a6'), r(1, 1, 8, 1, '#5c48bd');
  },
  bench(r) {
    r(0, 0, 32, 7, INK), r(1, 1, 30, 2, '#e0a268'), r(1, 4, 30, 2, '#c07f45'), r(0, 9, 32, 5, INK), r(1, 10, 30, 3, '#e0a268');
    r(3, 6, 3, 12, INK), r(26, 6, 3, 12, INK);
  },
  shroom(r) {
    r(4, 7, 6, 7, INK), r(5, 7, 4, 6, '#ffe9d2'), blob(r, 7, 5, 7, 4, INK), blob(r, 7, 5, 6, 3, '#e8319f'), r(3, 4, 2, 2, '#fff'), r(8, 3, 2, 2, '#fff');
  },
  fountain(r, f) {
    blob(r, 24, 33, 24, 10, INK), blob(r, 24, 32, 23, 9, '#a99bf0'), blob(r, 24, 32, 20, 7, INK), blob(r, 24, 33, 19, 6, '#2f7fd6'), blob(r, 22, 31, 12, 3, '#5cb9f2');
    r(20, 14, 8, 20, INK), r(21, 14, 6, 19, '#a99bf0'), r(25, 14, 2, 19, '#7b6ad6');
    blob(r, 24, 14, 12, 4, INK), blob(r, 24, 13, 11, 3, '#c9bffb'), blob(r, 24, 13, 8, 2, '#5cb9f2');
    const drops = f ? [[23, 2], [18, 5], [30, 6], [14, 11], [33, 12], [11, 20], [36, 21], [13, 27], [34, 28]] : [[24, 4], [20, 3], [28, 3], [16, 8], [31, 9], [12, 15], [35, 16], [11, 24], [36, 25]];
    for (const [x, y] of drops) r(x!, y!, 2, 3, '#d8f1ff');
    r(23, 5, 2, 7, '#9ad8fb');
  },
  arch(r, f) {
    r(0, 6, 9, 40, INK), r(1, 7, 7, 38, '#8a5a34'), r(55, 6, 9, 40, INK), r(56, 7, 7, 38, '#8a5a34'), r(0, 0, 64, 14, INK), r(1, 1, 62, 11, '#1d6a48');
    for (let i = 0; i < 15; i++) r(2 + i * 4, 2 + ((i * 5) % 7), 3, 3, ['#ff7dbd', '#ffd23f', '#fff', '#5ce1e6'][(i + f) % 4]!);
    for (const [x, y] of [[2, 18], [5, 25], [2, 32], [57, 16], [60, 24], [57, 34]] as const) r(x, y, 3, 3, '#3fae72');
  },
  tent(r) {
    for (let y = 0; y < 34; y++) {
      const h = 2 + Math.floor(y * 0.66);
      r(24 - h - 1, y + 1, h * 2 + 2, 1, INK), r(24 - h, y + 1, h, 1, y % 8 < 4 ? '#e8319f' : '#ff7dbd'), r(24, y + 1, h, 1, y % 8 < 4 ? '#b01f78' : '#d1559f');
    }
    for (let y = 12; y < 34; y++) r(24 - Math.floor((y - 11) * 0.42), y + 1, Math.floor((y - 11) * 0.84) + 1, 1, '#2a0f3f');
    r(0, 34, 48, 2, INK), r(23, 0, 2, 3, '#ffd23f'), r(25, 0, 5, 3, '#5ce1e6');
  },
  fire(r, f) {
    r(1, 17, 18, 5, INK), r(2, 18, 7, 3, '#8a5a34'), r(11, 18, 7, 3, '#66401f'), r(7, 19, 6, 2, '#c07f45');
    const k = f ? 1 : 0;
    blob(r, 10, 12, 6, 6, '#e8402e'), r(7 + k * 3, 2 + k, 3, 6, '#e8402e'), r(12 - k * 3, 5, 2, 4, '#ff8a1f'), blob(r, 10, 13, 4, 4, '#ff8a1f'), blob(r, 10, 15, 2, 2, '#ffe14a'), r(9 + k, 8, 2, 4, '#ffe14a');
  },
  easel(r) {
    r(4, 6, 2, 26, INK), r(18, 6, 2, 26, INK), r(11, 0, 2, 26, INK), r(1, 3, 22, 21, INK), r(2, 4, 20, 19, '#e0a268'), r(4, 6, 16, 15, '#fff8e8');
  },
  bookcase(r, f) {
    // A roof of leaves, a sign, and three boards for whoever was caught last.
    r(0, 14, 160, 74, INK), r(2, 16, 156, 70, '#9a6236'), r(6, 20, 148, 62, '#3a1f4d');
    for (const y of [38, 58, 78]) r(4, y, 152, 4, '#d3935a'), r(4, y + 3, 152, 1, '#7a4a24');
    r(2, 16, 3, 70, '#d3935a'), r(155, 16, 3, 70, '#7a4a24');
    r(0, 6, 160, 12, INK), r(1, 7, 158, 9, '#1d6a48');
    for (let i = 0; i < 31; i++) r(3 + i * 5, 7 + ((i * 3) % 5), 4, 4, i % 3 ? '#3fae72' : ['#ff7dbd', '#ffd23f'][(i + f) % 2]!);
    r(48, 0, 64, 20, INK), r(50, 2, 60, 16, '#d1268b'), r(50, 2, 60, 2, '#ff7dbd');
  },
};
export const plant = (id: PlantId, frame: 0 | 1 = 0): HTMLCanvasElement => sheet(`garden:${id}:${frame}`, PLANT[id].w, PLANT[id].h, (r) => PAINT[id](r, frame));

export type Ground = 'grass' | 'path' | 'water' | 'hedge';
/** Everything flat. `what`: the ground of each tile. Edges between two kinds are rounded off. */
export function gardenFloor(cols: number, rows: number, what: (x: number, y: number) => Ground): HTMLCanvasElement {
  return sheet(`garden-floor:${cols}:${rows}`, cols * T, rows * T, (r) => {
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const X = x * T, Y = y * T, kind = what(x, y), n = (x * 7 + y * 13 + ((x * y) % 5)) % 17;
        r(X, Y, T, T, GRASS[(x + y) % 2]!);
        if (kind === 'grass') {
          if (n % 4 === 0) r(X + 3, Y + 9, 1, 3, GRASS[2]), r(X + 5, Y + 8, 1, 4, GRASS[2]), r(X + 7, Y + 10, 1, 2, GRASS[2]);
          if (n === 3 || n === 11) {
            const c = ['#ff9fd0', '#ffd23f', '#fff', '#b7a9f5'][(x + y * 3) % 4]!;
            for (const [i, j] of [[4, 4], [11, 10]] as const) r(X + i, Y + j - 1, 1, 3, c), r(X + i - 1, Y + j, 3, 1, c), r(X + i, Y + j, 1, 1, '#e08a1e');
          }
          continue;
        }
        const same = (i: number, j: number) => what(x + i, y + j) === kind;
        const [u, d, l, k] = [same(0, -1), same(0, 1), same(-1, 0), same(1, 0)];
        const [base, rim, spot] = kind === 'path' ? ['#e3c08a', '#b98d55', '#f3d9ab'] : kind === 'water' ? ['#2f7fd6', '#bfe9ff', '#5cb9f2'] : ['#1a5f41', '#0f3d2b', '#2f8a5d'];
        for (let j = 0; j < T; j++)
          for (let i = 0; i < T; i++) {
            // How deep inside a rounded corner, where two sides end.
            const cut = (a: boolean, b: boolean, di: number, dj: number) => !a && !b && Math.hypot(Math.max(0, 6 - di), Math.max(0, 6 - dj)) > 6;
            if (cut(u, l, i, j) || cut(u, k, T - 1 - i, j) || cut(d, l, i, T - 1 - j) || cut(d, k, T - 1 - i, T - 1 - j)) continue;
            const edge = (!u && j < 1) || (!d && j > T - 2) || (!l && i < 1) || (!k && i > T - 2);
            r(X + i, Y + j, 1, 1, edge ? rim! : base!);
          }
        if (kind === 'path' && n % 3 === 0) r(X + 5, Y + 6, 3, 2, spot!), r(X + 10, Y + 11, 2, 1, rim!);
        if (kind === 'water' && n % 2 === 0) r(X + 3, Y + 7, 7, 1, spot!), r(X + 6, Y + 9, 5, 1, spot!);
        if (kind === 'hedge') r(X + 2, Y + 3, 4, 3, spot!), r(X + 9, Y + 8, 4, 3, spot!), n % 5 === 0 && r(X + 6, Y + 6, 3, 3, ['#ff7dbd', '#ffd23f'][x % 2]!);
      }
  });
}

/* ---------- small things: food, a ball, and what is found ---------- */

export type BitId = 'berry' | 'cookie' | 'pizza' | 'melon' | 'ball' | 'coin' | 'ticket' | 'heart' | 'note';
/** Eleven across, a letter for each colour. */
const BITS: Readonly<Record<BitId, readonly [colors: Readonly<Record<string, string>>, ...rows: string[]]>> = {
  berry: [{ k: INK, g: '#4fc46a', r: '#ff3b5c', d: '#c41f45', w: '#ffe9a8' }, '....kkk....', '..kkgggkk..', '.kgggkgggk.', 'krrggrggrrk', 'krwrrrrwrrk', 'krrrrwrrrdk', '.krwrrrrwk.', '.krrrwrrdk.', '..krrrrdk..', '...krrdk...', '....kkk....'],
  cookie: [{ k: INK, c: '#e0a45c', l: '#f6cf94', d: '#6b3b1e' }, '...kkkkk...', '.kklllcckk.', '.klldccclk.', 'kllccccdcck', 'klcccdccdck', 'kcdcccccdck', 'kcccccdccck', 'kccdccccck.', '.kcccdcdck.', '.kkccccckk.', '...kkkkk...'],
  pizza: [{ k: INK, b: '#c9803d', y: '#ffd257', r: '#e8402e', l: '#ffe9a0' }, '.kkkkkkkkk.', 'kbbbbbbbbbk', 'kbbbbbbbbbk', '.kylyyyyyk.', '.kyrryyryk.', '..krryyrk..', '..kyyyyyk..', '...kyrrk...', '...kyrrk...', '....kyk....', '.....k.....'],
  melon: [{ k: INK, g: '#2f9a4f', l: '#c9f29b', r: '#ff4d6a', d: '#3a0f24' }, '...........', 'kkkkkkkkkkk', 'kgrrrrrrrgk', 'kglrrdrrlgk', 'kglrrrrrlgk', '.kglrdrlgk.', '.kkglrlgkk.', '..kkglgkk..', '...kkgkk...', '....kkk....', '...........'],
  ball: [{ k: INK, p: '#ff5ca8', w: '#ffffff', c: '#5ce1e6', y: '#ffd23f' }, '...kkkkk...', '.kkwppcckk.', '.kwwppccck.', 'kwwpppcccck', 'kppppwwcccc', 'kpppwwwwyyk', 'kyyyywwwwpk', 'kyyyyccpppk', '.kyycccppk.', '.kkycccpkk.', '...kkkkk...'],
  coin: [{ k: '#a86400', y: '#ffd23f', w: '#fff3a6', p: '#d1268b' }, '...kkkkk...', '..kwwwyyk..', '.kwyyyyyyk.', 'kwyyyppyyyk', 'kwyyppyyyyk', 'kwyypyyyyyk', 'kwyppyyyyyk', 'kyyypyyyyyk', '.kyyyyyyyk.', '..kyyyyyk..', '...kkkkk...'],
  ticket: [{ k: '#7a1230', r: '#ff5a5a', w: '#ffe3d0' }, '...........', '...........', 'kkkkkkkkkkk', 'krrrkrrrrrk', '.krrkrwwwk.', '.krrkrrrrk.', '.krrkrwwwk.', 'krrrkrrrrrk', 'kkkkkkkkkkk', '...........', '...........'],
  heart: [{ r: '#ff5ca8', w: '#ffd0e6' }, '...........', '..rr...rr..', '.rwwr.rrrr.', '.rwrrrrrrr.', '.rrrrrrrrr.', '..rrrrrrr..', '...rrrrr...', '....rrr....', '.....r.....', '...........', '...........'],
  note: [{ y: '#fff3a6' }, '...........', '....yyyyy..', '....yyyyy..', '....y...y..', '....y...y..', '....y...y..', '..yyy.yyy..', '..yyy.yyy..', '...........', '...........', '...........'],
};
export const BIT = 11;
export const bit = (id: BitId): HTMLCanvasElement =>
  sheet(`bit:${id}`, BIT, BIT, (r) => {
    const [colors, ...rows] = BITS[id];
    rows.forEach((row, y) => [...row].slice(0, BIT).forEach((ch, x) => ch !== '.' && r(x, y, 1, 1, colors[ch] ?? INK)));
  });
const bitUrls = new Map<BitId, string>();
export function bitUrl(id: BitId): string {
  if (!bitUrls.has(id)) bitUrls.set(id, bit(id).toDataURL());
  return bitUrls.get(id)!;
}
