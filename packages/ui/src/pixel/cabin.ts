import { HALL_TILE as T } from './arcade';
import { INK, sheet, type Draw } from './sheet';

/*
 * A player's own arcade, from above: the room, a cabinet for each game with its cup on top, and
 * the furniture. One art pixel to a canvas pixel, like the hall.
 */
export const CABINET = { w: 32, h: 72 } as const;
const CUP = ['', '#c9834f', '#dfe6ff', '#ffd23f', '#ff5ca8', '#fff3a6'] as const, CUP_DARK = ['', '#8a5328', '#97a3c8', '#b87900', '#a01a6a', '#d9a41e'] as const;
/**
 * `rank`: 1 to 4, and 5 for a machine of gold all over. The cup on it says which, and the machine itself is richer with each: plain,
 * silver rails and lamps, a gold front, and for Krazy a pink one that glows and never stops blinking.
 * The screen is left dark: the game's own picture goes there.
 */
export const cabinet = (hue: number, rank: number, frame: 0 | 1 = 0): HTMLCanvasElement =>
  sheet(`cabinet:${hue}:${rank}:${frame}`, CABINET.w, CABINET.h, (r) => {
    const gold = rank > 4, c = gold ? '#ffc928' : `hsl(${hue} 72% 52%)`, d = gold ? '#b87900' : `hsl(${hue} 72% 34%)`, l = gold ? '#fff3a6' : `hsl(${hue} 85% 72%)`, top = CABINET.h - 56;
    r(1, top + 2, 30, 54, INK), r(2, top + 3, 28, 52, c), r(25, top + 3, 5, 52, d), r(2, top + 3, 2, 52, l);
    r(3, top + 4, 26, 6, '#1a1046');
    for (let i = 0; i < 5; i++) r(6 + i * 5, top + 6, 2, 2, (i + frame) % 2 ? '#ffd23f' : '#6b4a1a');
    r(4, top + 11, 24, 24, INK), r(5, top + 12, 22, 22, frame ? '#1c1450' : '#1f175a');
    r(3, top + 37, 26, 6, l), r(3, top + 42, 26, 1, d), r(8, top + 34, 2, 5, '#dfe6ff'), r(6, top + 32, 6, 4, '#ff5a5a'), r(17, top + 38, 3, 3, '#5fd38d'), r(22, top + 38, 3, 3, '#ffd23f');
    r(9, top + 47, 14, 6, INK), r(11, top + 49, 4, 2, '#ffd23f');
    if (rank >= 2) {
      const rail = CUP[rank]!, deep = CUP_DARK[rank]!;
      // Rails down both sides, with lamps running along them.
      r(0, top + 3, 3, 51, INK), r(1, top + 4, 2, 49, rail), r(29, top + 3, 3, 51, INK), r(29, top + 4, 2, 49, deep);
      for (let i = 0; i < 6; i++) r(1, top + 7 + i * 8, 2, 3, (i + frame) % 2 ? '#fff' : deep), r(29, top + 7 + i * 8, 2, 3, (i + frame) % 2 ? deep : '#fff');
      r(3, top + 3, 26, 2, rail), r(3, top + 53, 26, 2, rail);
    }
    if (rank >= 3) {
      // A lit sign and a framed screen, and a star on the door.
      r(3, top + 5, 26, 5, frame ? CUP[rank]! : '#fff'), r(5, top + 6, 22, 3, '#1a1046');
      for (let i = 0; i < 6; i++) r(6 + i * 4, top + 7, 2, 1, (i + frame) % 2 ? '#ffd23f' : '#ff5ca8');
      r(4, top + 11, 24, 1, CUP[rank]!), r(4, top + 34, 24, 1, CUP[rank]!), r(4, top + 11, 1, 24, CUP[rank]!), r(27, top + 11, 1, 24, CUP_DARK[rank]!);
      r(9, top + 47, 14, 6, INK), r(15, top + 47, 2, 6, '#ffd23f'), r(13, top + 49, 6, 2, '#ffd23f'), r(14, top + 48, 4, 4, '#ffd23f');
    }
    if (rank >= 4) {
      // Rainbow round the joystick, and sparks that change places.
      ['#ff5a5a', '#ffb52e', '#ffe14a', '#5fd38d', '#5ce1e6', '#b06bff'].forEach((x, i, all) => r(4 + i * 4, top + 43, 4, 2, all[(i + frame * 3) % 6]!));
      for (const [x, y] of (frame ? [[3, 8], [27, 3], [2, 0]] : [[27, 9], [3, 2], [28, 0]]) as [number, number][]) r(x, y, 1, 3, '#fff'), r(x - 1, y + 1, 3, 1, '#fff');
    }
    if (!rank) return;
    const g = CUP[rank]!, k = CUP_DARK[rank]!;
    r(9, 0, 14, 11, INK), r(10, 1, 12, 7, g), r(18, 1, 4, 7, k), r(11, 2, 2, 4, '#fff'), r(6, 2, 4, 6, INK), r(7, 3, 2, 3, g), r(22, 2, 4, 6, INK), r(23, 3, 2, 3, k), r(12, 8, 8, 2, g);
    r(14, 10, 4, 4, INK), r(15, 10, 2, 4, k), r(10, 13, 12, 5, INK), r(11, 14, 10, 3, '#5c48bd');
    if (rank === 4) r(14, 3, 4, 3, '#ffd23f');
    // A gleam that crosses it.
    if (gold) for (let i = 0; i < 12; i++) r((frame ? 20 : 6) + (i >> 2), top + 46 - i, 2, 1, '#fff');
  });

export type PieceId = 'rug' | 'stool' | 'fern' | 'lava' | 'popcorn' | 'soda' | 'sofa' | 'jukebox' | 'tank' | 'statue' | 'lantern' | 'chest' | 'cauldron' | 'rocket' | 'mirror' | 'throne';
export const PIECE: Readonly<Record<PieceId, { readonly w: number; readonly h: number }>> = {
  rug: { w: 64, h: 40 },
  stool: { w: 16, h: 18 },
  fern: { w: 16, h: 32 },
  lava: { w: 16, h: 36 },
  popcorn: { w: 32, h: 46 },
  soda: { w: 32, h: 50 },
  sofa: { w: 48, h: 26 },
  jukebox: { w: 32, h: 48 },
  tank: { w: 48, h: 38 },
  statue: { w: 16, h: 40 },
  lantern: { w: 16, h: 38 },
  chest: { w: 32, h: 28 },
  cauldron: { w: 32, h: 36 },
  rocket: { w: 32, h: 62 },
  mirror: { w: 32, h: 54 },
  throne: { w: 32, h: 52 },
};
const DRAW: Readonly<Record<PieceId, (r: Draw, f: number) => void>> = {
  rug(r) {
    for (let y = -19; y < 20; y++) {
      const half = Math.round(31 * Math.sqrt(1 - (y * y) / 380)), ring = Math.abs(y);
      r(32 - half, 20 + y, half * 2, 1, INK), r(33 - half, 20 + y, half * 2 - 2, 1, '#ff7dbd');
      if (ring < 16) r(32 - Math.round(half * 0.84), 20 + y, Math.round(half * 1.68), 1, '#7b3cff');
      if (ring < 10) r(32 - Math.round(half * 0.5), 20 + y, half, 1, '#ffd23f');
    }
  },
  stool(r) {
    r(1, 2, 14, 7, INK), r(2, 3, 12, 4, '#ff5ca8'), r(2, 6, 12, 2, '#a01a6a'), r(7, 9, 2, 6, '#dfe6ff'), r(3, 14, 10, 4, INK), r(4, 15, 8, 2, '#8f7bf0');
  },
  fern(r) {
    r(3, 20, 10, 12, INK), r(4, 21, 8, 10, '#e08a1e'), r(9, 21, 3, 10, '#a55f0c');
    for (const [x, y, w, h] of [[7, 3, 2, 18], [2, 8, 3, 9], [11, 7, 3, 10], [0, 13, 3, 5], [13, 14, 3, 4], [4, 2, 3, 7], [9, 1, 3, 6]] as const) r(x, y, w, h, '#2fae6b'), r(x, y, 1, h, '#8df0b8');
  },
  lava(r, f) {
    r(3, 4, 10, 25, INK), r(4, 5, 8, 23, '#5a1a8f'), r(5, f ? 8 : 12, 5, 5, '#ff7dbd'), r(6, f ? 18 : 20, 4, 6, '#ff7dbd'), r(5, f ? 15 : 7, 2, 2, '#ffd0e6'), r(4, 1, 8, 4, INK), r(5, 2, 6, 2, '#ffd23f'), r(2, 28, 12, 8, INK), r(3, 29, 10, 6, '#ffd23f'), r(9, 29, 4, 6, '#b87900');
  },
  popcorn(r, f) {
    r(0, 0, 32, 9, INK);
    for (let i = 0; i < 6; i++) r(1 + i * 5, 1, 5, 7, i % 2 ? '#fff' : '#ff3b5c');
    r(2, 9, 28, 22, INK), r(3, 10, 26, 20, '#2a5fae');
    for (let i = 0; i < 18; i++) r(4 + ((i * 7) % 23), 20 + ((i * 5) % 9) - (f && i % 3 === 0 ? 3 : 0), 3, 3, i % 2 ? '#fff3c0' : '#ffe08a');
    r(1, 30, 30, 11, INK), r(2, 31, 28, 9, '#ff3b5c'), r(2, 37, 28, 3, '#a8173a'), r(3, 39, 7, 7, INK), r(5, 41, 3, 3, '#dfe6ff'), r(22, 39, 7, 7, INK), r(24, 41, 3, 3, '#dfe6ff');
  },
  soda(r, f) {
    r(1, 0, 30, 50, INK), r(2, 1, 28, 48, '#1fa7c9'), r(25, 1, 5, 48, '#12708a'), r(2, 1, 2, 48, '#9af0ff'), r(4, 3, 19, 29, INK), r(5, 4, 17, 27, f ? '#e8fbff' : '#d3f4ff');
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) r(7 + x * 5, 6 + y * 8, 3, 6, ['#ff3b5c', '#ffd23f', '#5fd38d', '#8f6bff'][(x + y * 2) % 4]!), r(6 + x * 5, 12 + y * 8, 5, 1, '#7aa');
    r(24, 8, 3, 9, '#0b0626'), r(24, 9, 2, 2, '#5fd38d'), r(5, 36, 17, 8, INK), r(6, 37, 15, 5, '#0b3a4a');
  },
  sofa(r) {
    r(1, 0, 46, 17, INK), r(2, 1, 44, 14, '#7b3cff'), r(2, 1, 44, 3, '#b08bff'), r(24, 2, 1, 13, '#4826b0'), r(0, 8, 9, 16, INK), r(1, 9, 7, 13, '#8f55ff'), r(39, 8, 9, 16, INK), r(40, 9, 7, 13, '#8f55ff'), r(8, 13, 32, 10, INK), r(9, 14, 30, 6, '#a273ff'), r(23, 14, 1, 6, '#4826b0'), r(9, 20, 30, 2, '#4826b0'), r(3, 23, 4, 3, INK), r(41, 23, 4, 3, INK);
  },
  jukebox(r, f) {
    r(4, 0, 24, 5, INK), r(1, 4, 30, 44, INK), r(5, 1, 22, 4, '#ffb52e'), r(2, 5, 28, 42, '#ff8a3d'), r(5, 5, 22, 40, '#b8430c');
    for (let i = 0; i < 6; i++) r(3, 8 + i * 6, 2, 4, (i + f) % 2 ? '#5ce1e6' : '#ff5ca8'), r(27, 8 + i * 6, 2, 4, (i + f) % 2 ? '#ff5ca8' : '#5ce1e6');
    r(7, 8, 18, 13, INK), r(8, 9, 16, 11, '#ffe9a8'), r(11, 10, 10, 10, INK), r(15, 14, 2, 2, f ? '#ff5ca8' : '#ffd23f'), r(7, 24, 18, 4, '#ffd23f');
    for (let i = 0; i < 5; i++) r(8 + i * 4, 31, 2, 12, '#5c1f04');
  },
  tank(r, f) {
    r(0, 0, 48, 28, INK), r(1, 1, 46, 26, '#1f7fd6'), r(1, 1, 46, 3, '#8fe2ff'), r(1, 23, 46, 4, '#e3c08a');
    r(6, 14, 2, 9, '#2fae6b'), r(9, 10, 2, 13, '#5fd38d'), r(38, 12, 2, 11, '#2fae6b'), r(41, 16, 2, 7, '#5fd38d');
    const fish = (x: number, y: number, c: string) => (r(x, y, 6, 4, c), r(x + 6, y - 1, 2, 6, c), r(x + 1, y + 1, 1, 1, INK));
    fish(f ? 14 : 16, 8, '#ff8a3d'), fish(f ? 28 : 26, 15, '#ffd23f'), r(f ? 23 : 24, f ? 6 : 11, 2, 2, '#d3f4ff');
    r(3, 27, 42, 11, INK), r(4, 28, 40, 9, '#5c48bd'), r(4, 28, 40, 2, '#8f7bf0');
  },
  statue(r) {
    r(1, 28, 14, 12, INK), r(2, 29, 12, 10, '#8f7bf0'), r(10, 29, 4, 10, '#5c48bd');
    for (const [y, x, w] of [[2, 7, 2], [5, 6, 4], [8, 1, 14], [11, 3, 10], [14, 4, 8], [17, 3, 10], [20, 2, 4], [20, 10, 4]] as const) r(x - 1, y - 1, w + 2, 5, INK);
    for (const [y, x, w] of [[2, 7, 2], [5, 6, 4], [8, 1, 14], [11, 3, 10], [14, 4, 8], [17, 3, 10], [20, 2, 4], [20, 10, 4]] as const) r(x, y, w, 3, '#ffd23f'), r(x, y, 1, 3, '#fff3a6');
    r(6, 24, 4, 5, INK), r(7, 24, 2, 4, '#b87900');
  },
  lantern(r, f) {
    r(7, 0, 2, 3, INK), r(3, 2, 10, 3, INK), r(0, 5, 16, 5, INK), r(1, 6, 14, 3, '#9aa3b8'), r(1, 6, 14, 1, '#c9d2e6'), r(2, 9, 12, 12, INK), r(3, 10, 10, 10, f ? '#ffd76a' : '#ffb52e'), r(7, 10, 2, 10, '#8a92a6'), r(3, 14, 10, 1, '#8a92a6');
    r(1, 20, 14, 4, INK), r(2, 21, 12, 2, '#9aa3b8'), r(5, 23, 6, 10, INK), r(6, 23, 4, 10, '#7d869c'), r(6, 23, 1, 10, '#b4bdd1'), r(1, 32, 14, 6, INK), r(2, 33, 12, 4, '#9aa3b8'), r(2, 33, 12, 1, '#c9d2e6');
  },
  chest(r, f) {
    // The lid is up, and what is in it shines.
    r(2, 0, 28, 11, INK), r(3, 1, 26, 9, '#a5632c'), r(3, 1, 26, 2, '#c98a4a'), r(3, 7, 26, 3, '#6e3c17'), r(6, 1, 3, 9, '#ffd23f'), r(23, 1, 3, 9, '#ffd23f');
    r(1, 9, 30, 19, INK), r(3, 10, 26, 6, '#4a2510');
    for (let i = 0; i < 8; i++) r(4 + i * 3, 11 + (i % 3), 3, 4, i % 2 ? '#ffd23f' : '#ffe98a');
    r(f ? 9 : 19, 10, 2, 2, '#fff'), r(14, 9, 4, 4, '#ff5ca8'), r(15, 10, 1, 1, '#fff');
    r(2, 15, 28, 12, '#a5632c'), r(2, 15, 28, 2, '#c98a4a'), r(2, 24, 28, 3, '#6e3c17'), r(6, 15, 3, 12, '#ffd23f'), r(23, 15, 3, 12, '#ffd23f'), r(13, 15, 6, 7, INK), r(14, 16, 4, 5, '#ffd23f'), r(15, 18, 2, 2, INK);
  },
  cauldron(r, f) {
    r(5, f ? 4 : 1, 5, 5, '#8df07a'), r(6, f ? 5 : 2, 2, 2, '#e6ffd9'), r(20, f ? 0 : 4, 4, 4, '#5fd36a'), r(14, f ? 7 : 5, 3, 3, '#8df07a');
    r(2, 9, 28, 6, INK), r(3, 10, 26, 4, '#5a5570'), r(5, 11, 22, 3, '#35c04a'), r(f ? 9 : 17, 11, 5, 2, '#a7ff9a');
    r(3, 14, 26, 16, INK), r(1, 17, 30, 10, INK), r(4, 15, 24, 14, '#3a3650'), r(2, 18, 28, 8, '#3a3650'), r(5, 16, 4, 10, '#6a6588'), r(23, 16, 4, 12, '#262338');
    r(5, 29, 4, 5, INK), r(23, 29, 4, 5, INK), r(8, 32, 16, 4, INK), r(10, f ? 30 : 31, 3, 4, '#ff8a1f'), r(15, f ? 31 : 29, 3, 5, '#ffd23f'), r(20, f ? 30 : 31, 2, 4, '#ff8a1f');
  },
  rocket(r, f) {
    for (const [y, x, w] of [[0, 14, 4], [3, 12, 8], [7, 10, 12], [12, 9, 14]] as const) r(x, y, w, 46 - y, INK);
    r(15, 2, 2, 3, '#ff5a5a'), r(13, 5, 6, 4, '#ff5a5a'), r(11, 9, 10, 5, '#ff5a5a'), r(10, 14, 12, 30, '#eef2ff'), r(19, 14, 3, 30, '#aab4d8'), r(10, 14, 2, 30, '#fff');
    r(12, 18, 8, 8, INK), r(13, 19, 6, 6, '#5ce1e6'), r(14, 20, 2, 2, '#fff'), r(10, 32, 12, 2, '#ff5a5a'), r(10, 41, 12, 3, '#8f7bf0');
    r(3, 30, 7, 18, INK), r(4, 32, 6, 14, '#ff5a5a'), r(4, 32, 2, 14, '#ff9a9a'), r(22, 30, 7, 18, INK), r(22, 32, 6, 14, '#c73a3a');
    r(11, 46, 10, 4, INK), r(13, 48, 6, f ? 11 : 8, '#ffb52e'), r(14, 48, 4, f ? 7 : 5, '#fff3a6'), r(6, 57, 20, 5, INK), r(7, 58, 18, 3, '#5c48bd');
    r(13, 50, 6, f ? 8 : 6, '#ffb52e'), r(14, 50, 4, f ? 5 : 3, '#fff3a6');
  },
  mirror(r, f) {
    // A ball of mirrors on a stand of its own.
    for (let y = 0; y < 26; y++) {
      const half = Math.round(13 * Math.sqrt(1 - ((y - 12.5) / 13) ** 2)) + 1;
      r(16 - half, y + 1, half * 2, 1, INK);
      for (let x = -half + 1; x < half - 1; x++) {
        const k = ((Math.floor((x + 14) / 3) * 5 + Math.floor(y / 3) * 3 + f * 2) % 7);
        r(16 + x, y + 1, 1, 1, y % 3 === 0 || (x + 14) % 3 === 0 ? '#5b5f8f' : ['#eef2ff', '#aab4e8', '#ff9ccd', '#cfd6ff', '#9af0ff', '#8f97cf', '#ffe98a'][k]!);
      }
    }
    r(14, 27, 4, 18, INK), r(15, 27, 2, 18, '#dfe6ff'), r(6, 44, 20, 10, INK), r(7, 45, 18, 8, '#35e08a'), r(7, 45, 18, 2, '#b3ffd6'), r(7, 50, 18, 3, '#159a58');
    for (const [x, y] of (f ? [[2, 6], [28, 17]] : [[28, 4], [1, 18]]) as [number, number][]) r(x, y, 1, 5, '#fff'), r(x - 2, y + 2, 5, 1, '#fff');
  },
  throne(r, f) {
    r(5, 2, 22, 34, INK), r(6, 3, 20, 32, '#ffd23f'), r(6, 3, 20, 2, '#fff3a6'), r(8, 6, 16, 28, '#c2268a'), r(8, 6, 16, 2, '#ff7dbd'), r(21, 6, 3, 28, '#8f1a66');
    for (const [x, y] of [[12, 11], [18, 11], [15, 16], [12, 21], [18, 21]] as const) r(x, y, 2, 2, '#ffd23f');
    r(4, 0, 5, 5, INK), r(5, 1, 3, 3, f ? '#9af0ff' : '#5ce1e6'), r(23, 0, 5, 5, INK), r(24, 1, 3, 3, f ? '#9af0ff' : '#5ce1e6'), r(13, 0, 6, 5, INK), r(14, 1, 4, 3, '#ff5a5a');
    r(1, 22, 7, 24, INK), r(2, 23, 5, 22, '#ffd23f'), r(2, 23, 5, 2, '#fff3a6'), r(24, 22, 7, 24, INK), r(25, 23, 5, 22, '#d9a41e'), r(7, 32, 18, 12, INK), r(8, 33, 16, 5, '#ff5ca8'), r(8, 38, 16, 5, '#a01a6a');
    r(3, 45, 26, 7, INK), r(4, 46, 24, 5, '#b87900'), r(4, 46, 24, 1, '#ffd23f');
  },
};
export const piece = (id: PieceId, frame: 0 | 1 = 0): HTMLCanvasElement => sheet(`piece:${id}:${frame}`, PIECE[id].w, PIECE[id].h, (r) => DRAW[id](r, frame));

const PLANKS = ['#8a5a34', '#7d4f2c', '#94633b'] as const;
/** The room itself: `x0` to `x0 + wide` across, `rows` down, `back` rows of wall. */
export function cabinRoom(cols: number, rows: number, x0: number, wide: number, back: number, floor: string, wall: string, neon: string): HTMLCanvasElement {
  return sheet(`cabin:${[cols, rows, x0, wide, back, floor, wall, neon].join()}`, cols * T, rows * T, (r) => {
    r(0, 0, cols * T, rows * T, '#0b0626');
    const X0 = x0 * T, W = wide * T, B = back * T, H = (rows - 1) * T;
    r(X0 - 5, 0, W + 10, H + 6, INK), r(X0 - 3, 0, W + 6, H + 4, '#1a1046');
    for (let y = back; y < rows - 1; y++)
      for (let x = x0; x < x0 + wide; x++) {
        const X = x * T, Y = y * T, odd = (x + y) % 2, n = (x * 7 + y * 13) % 11;
        if (floor === 'wood') {
          for (let i = 0; i < 2; i++) r(X, Y + i * 8, T, 8, PLANKS[(y * 2 + i + (x >> 2)) % 3]!), r(X, Y + i * 8 + 7, T, 1, '#5f3a1e');
          if ((x + y * 2) % 4 === 0) r(X, Y, 1, 7, '#5f3a1e');
        } else if (floor === 'checker') r(X, Y, T, T, odd ? '#e4dcff' : '#241162'), odd && r(X, Y + T - 1, T, 1, '#b7a9f5');
        else if (floor === 'space') {
          r(X, Y, T, T, odd ? '#0d0a33' : '#110d3d');
          if (n % 3 === 0) r(X + n, Y + ((n * 5) % 15), 1, 1, '#fff');
          if (n === 5) r(X + 4, Y + 6, 6, 5, '#8f6bff'), r(X + 2, Y + 8, 10, 1, '#ffd23f');
        } else if (floor === 'candy') r(X, Y, T, T, ((x + y) >> 1) % 2 ? '#ff9ccd' : '#ffd0e6'), n === 3 && r(X + 6, Y + 6, 4, 4, '#5ce1e6'), n === 8 && r(X + 6, Y + 6, 4, 4, '#ffe14a');
        else {
          r(X, Y, T, T, odd ? '#2b1a6b' : '#26165f');
          if (n === 0) r(X + 4, Y + 5, 5, 1, '#ff5ca866'), r(X + 8, Y + 6, 1, 3, '#ff5ca866');
          if (n === 4) r(X + 10, Y + 10, 2, 2, '#ffd23f55');
          if (n === 7) r(X + 5, Y + 9, 1, 4, '#5ce1e655'), r(X + 3, Y + 11, 5, 1, '#5ce1e655');
        }
      }
    const base = { purple: '#3a2390', brick: '#8a3f3a', teal: '#12707a', night: '#100c3a', gold: '#b87900' }[wall] ?? '#3a2390';
    r(X0, 0, W, B, base);
    if (wall === 'brick') for (let y = 0; y < B; y += 8) for (let x = -8; x < W; x += 16) r(Math.max(X0, X0 + x + ((y / 8) % 2) * 8), y, 1, 8, '#5f2623'), r(X0, y + 7, W, 1, '#5f2623');
    else if (wall === 'night') for (let i = 0; i < W / 5; i++) r(X0 + ((i * 53) % W), (i * 29) % (B - 10), i % 4 ? 1 : 2, i % 4 ? 1 : 2, i % 3 ? '#fff' : '#ffd23f');
    else for (let x = 0; x < W; x += 32) r(X0 + x, 0, 1, B, 'rgba(0,0,0,.25)'), r(X0 + x + 1, 0, 1, B, 'rgba(255,255,255,.12)');
    r(X0, B - 6, W, 6, '#1a1046'), r(X0, B - 6, W, 1, neon), r(X0, 0, W, 4, INK), r(X0, 3, W, 1, neon), r(X0, B, W, 5, 'rgba(0,0,0,.3)');
    // The way in, through the back wall: the hall's light on the floor, and a lit frame round it.
    const D = (cols / 2 - 1) * T, W2 = 2 * T;
    r(D - 6, 0, W2 + 12, B, INK), r(D - 4, 0, 3, B, neon), r(D + W2 + 1, 0, 3, B, neon), r(D, 0, W2, B, '#1d1458');
    for (let y = 0; y < back; y++) r(D, y * T, T, T, y % 2 ? '#241a68' : '#1d1458'), r(D + T, y * T, T, T, y % 2 ? '#1d1458' : '#241a68');
    for (let y = 6; y < B; y += 12) r(D - 3, y, 1, 4, '#fff'), r(D + W2 + 2, y, 1, 4, '#fff');
    r(D, B, W2, 7, neon + '44'), r(D + 6, B + 7, W2 - 12, 5, neon + '22');
  });
}
