import { INK, sheet } from './sheet';

/* ---------- small things held in tricks ---------- */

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
