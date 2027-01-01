/*
 * Old statues, one of each achievement: a shape that belongs to the game, cut from one material,
 * on a stone base. Worked out as plain colours first, so that it can be tested without a canvas.
 */
export const STATUE = { w: 24, h: 32 } as const;
const H = 24; // The rows of the figure; the base takes the rest.

/** What a shape is cut with. Coordinates: 1–22 across, 1–23 down, standing on row 23. */
class Chisel {
  readonly mask = new Uint8Array(STATUE.w * H);
  readonly cuts = new Uint8Array(STATUE.w * H);
  #set(x: number, y: number, v: 0 | 1 | 2) {
    if (x < 1 || x > 22 || y < 1 || y >= H) return;
    const i = Math.floor(y) * STATUE.w + Math.floor(x);
    if (v === 2) this.cuts[i] = this.mask[i]!;
    else (this.mask[i] = v), (this.cuts[i] = 0);
  }
  #rect(x: number, y: number, w: number, h: number, v: 0 | 1 | 2) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.#set(x + i, y + j, v);
    return this;
  }
  #round(cx: number, cy: number, r: number, v: 0 | 1 | 2, ry = r) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (((x + 0.5 - cx) / r) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.#set(x, y, v);
    return this;
  }
  #line(x0: number, y0: number, x1: number, y1: number, t: number, v: 0 | 1 | 2) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) this.#rect(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), t, t, v);
    return this;
  }
  /** Stone: a block, a ball, a beam. */
  box = (x: number, y: number, w: number, h: number) => this.#rect(x, y, w, h, 1);
  ball = (cx: number, cy: number, r: number, ry?: number) => this.#round(cx, cy, r, 1, ry);
  beam = (x0: number, y0: number, x1: number, y1: number, t = 2) => this.#line(x0, y0, x1, y1, t, 1);
  /** Air. */
  gap = (x: number, y: number, w: number, h: number) => this.#rect(x, y, w, h, 0);
  hole = (cx: number, cy: number, r: number, ry?: number) => this.#round(cx, cy, r, 0, ry);
  /** Carved into it. */
  cut = (x: number, y: number, w = 1, h = 1) => this.#rect(x, y, w, h, 2);
  dent = (cx: number, cy: number, r: number, ry?: number) => this.#round(cx, cy, r, 2, ry);
  groove = (x0: number, y0: number, x1: number, y1: number, t = 1) => this.#line(x0, y0, x1, y1, t, 2);
  /** Steps up to the middle. */
  steps(top: number, rows: number, w0: number, grow: number) {
    for (let y = top, w = w0; y < H; y += rows, w += grow * 2) this.box(12 - w / 2, y, w, rows);
    return this;
  }
  tablet = (x: number, y: number, w: number) => this.box(x + 1, y, w - 2, 1).box(x, y + 1, w, H - y - 1);
}
type Carve = (c: Chisel) => unknown;

const grid = (c: Chisel, x: number, y: number, n: number, cell: number) => {
  for (let i = 1; i < n; i++) c.cut(x + i * (cell + 1) - 1, y, 1, n * (cell + 1) - 1).cut(x, y + i * (cell + 1) - 1, n * (cell + 1) - 1, 1);
  return c;
};
const snake = (c: Chisel) => c.ball(12, 20, 9, 4).ball(12, 15, 7, 3.4).groove(5, 18, 18, 18).box(12, 7, 4, 7).ball(12, 6, 5, 3.4).cut(9, 5).cut(13, 5).box(5, 7, 3, 1).cut(9, 21, 7).cut(9, 15, 6);

const SHAPES: Readonly<Record<string, Carve>> = {
  /* ---------- the games ---------- */
  // The stone that was read in two scripts, with a crossword on it.
  crossword: (c) => c.tablet(4, 3, 16).gap(4, 1, 2, 4).cut(6, 6, 3, 3).cut(10, 6, 3, 3).cut(14, 6, 3, 3).cut(10, 10, 3, 3).cut(6, 14, 3, 3).cut(10, 14, 3, 3).cut(14, 14, 3, 3).cut(10, 18, 3, 3),
  // An obelisk with an A on it.
  'english-crossword': (c) => c.box(11, 1, 2, 2).box(10, 3, 4, 2).box(9, 5, 6, 8).box(8, 13, 8, 11).cut(11, 7, 2, 1).cut(10, 8, 1, 4).cut(13, 8, 1, 4).cut(10, 10, 4, 1).cut(10, 15, 4).cut(10, 17, 4).cut(10, 19, 4),
  // Standing stones, joined at the top.
  connections: (c) => c.box(2, 9, 5, 15).box(10, 9, 4, 15).box(17, 9, 5, 15).box(1, 5, 11, 4).box(13, 5, 10, 4).cut(4, 14, 1, 4).cut(12, 17, 1, 3).cut(19, 12, 1, 4),
  // A cube of nine.
  sudoku: (c) => grid(c.box(3, 5, 18, 18).box(6, 2, 15, 3).box(5, 3, 2, 2).box(4, 4, 2, 1).box(3, 23, 18, 1), 4, 6, 3, 5).cut(3, 5, 18).cut(6, 8, 2, 2).cut(12, 14, 2, 2).cut(18, 20, 2, 2),
  // A tablet of letters.
  wordle: (c) => {
    c.tablet(3, 3, 18).ball(12, 4, 8, 3);
    for (const y of [7, 12, 17]) for (const x of [5, 10, 15]) c.cut(x, y, 4, 4);
    return c.box(6, 8, 2, 2).box(16, 13, 2, 2).box(11, 18, 2, 2);
  },
  // An owl: it finds.
  'word-search': (c) => c.ball(12, 9, 8, 7).box(5, 2, 3, 4).box(16, 2, 3, 4).ball(12, 16, 7, 7).box(8, 21, 3, 3).box(13, 21, 3, 3).dent(8.5, 9, 2.6).dent(15.5, 9, 2.6).box(8, 8, 2, 2).box(15, 8, 2, 2).cut(11, 11, 2, 3).cut(9, 16).cut(12, 16).cut(15, 16).cut(10, 18).cut(13, 18),
  // A temple of stairs.
  'word-ladder': (c) => c.box(9, 2, 6, 4).cut(11, 3, 2, 3).steps(6, 4, 10, 2).box(1, 22, 22, 2).cut(10, 6, 4, 1).cut(10, 8, 4, 1).cut(10, 10, 4, 1).cut(10, 12, 4, 1).cut(10, 14, 4, 1).cut(10, 16, 4, 1).cut(10, 18, 4, 1).cut(10, 20, 4, 1).cut(10, 22, 4, 1),
  // A snake, rolled up.
  zip: snake,
  // An aqueduct.
  flow: (c) => c.box(1, 4, 22, 20).gap(4, 9, 4, 5).gap(10, 9, 4, 5).gap(16, 9, 4, 5).hole(6, 9, 2, 2).hole(12, 9, 2, 2).hole(18, 9, 2, 2).gap(3, 18, 7, 6).gap(14, 18, 7, 6).hole(6.5, 18, 3.5, 2.4).hole(17.5, 18, 3.5, 2.4).cut(1, 6, 22).cut(1, 14, 22),
  // A snake that bites its own tail.
  loops: (c) => c.ball(12, 12.5, 10.5).hole(12, 12.5, 5.6).box(13, 1, 7, 6).cut(16, 3, 2, 1).cut(13, 5, 4, 1).gap(11, 1, 2, 6).cut(3, 12, 3).cut(4, 17, 3).cut(9, 20, 1, 3).cut(15, 20, 1, 3).cut(18, 15, 3).cut(18, 10, 3).cut(4, 8, 3).box(7, 22, 10, 2),
  // A jar with two handles.
  'water-sort': (c) => c.box(7, 1, 10, 2).box(9, 3, 6, 4).ball(12, 13, 8, 7).box(8, 20, 8, 2).box(7, 22, 10, 2).box(3, 4, 6, 2).box(3, 4, 2, 7).box(15, 4, 6, 2).box(19, 4, 2, 7).cut(5, 10, 14).cut(5, 15, 14).cut(6, 12).cut(8, 13).cut(10, 12).cut(12, 13).cut(14, 12).cut(16, 13),
  // A head cut in squares.
  nonogram: (c) => c.box(3, 3, 18, 3).box(5, 6, 14, 18).cut(7, 9, 4, 3).cut(13, 9, 4, 3).box(8, 10, 2, 2).box(14, 10, 2, 2).box(11, 10, 2, 6).cut(10, 16, 4).cut(8, 19, 8, 3).box(9, 19, 1, 2).box(12, 19, 1, 2).box(14, 19, 1, 2).cut(5, 4, 2).cut(9, 4, 2).cut(13, 4, 2).cut(17, 4, 2).box(3, 11, 2, 5).box(19, 11, 2, 5),
  // The turtle with the nine numbers on its back.
  'magic-square': (c) => grid(c.ball(11, 14, 9, 8).box(3, 16, 16, 3).box(18, 11, 5, 5).cut(20, 12).box(3, 20, 4, 4).box(14, 20, 4, 4).box(1, 18, 3, 2), 5, 8, 3, 3).cut(2, 17, 17).cut(6, 9).cut(10, 13).cut(14, 9),
  // Letters that hold each other up.
  'word-square': (c) => c.box(2, 13, 9, 11).box(13, 13, 9, 11).box(7, 2, 10, 11).cut(2, 13, 9, 1).cut(13, 13, 9, 1).cut(9, 5, 1, 6).cut(14, 5, 1, 6).cut(9, 5, 2).cut(10, 7, 1).cut(11, 8).cut(12, 9).cut(4, 16, 5).cut(8, 16, 1, 6).cut(4, 21, 5).cut(15, 16, 5).cut(19, 16, 1, 6).cut(16, 18, 1, 4),
  // One of the heads that look out to sea.
  worldle: (c) => c.box(7, 1, 10, 3).box(6, 3, 12, 15).box(7, 18, 11, 6).box(5, 6, 1, 8).box(18, 6, 1, 8).cut(7, 6, 4, 2).cut(13, 6, 4, 2).box(11, 5, 2, 9).box(10, 12, 4, 2).cut(10, 14, 4).cut(9, 16, 6).cut(7, 19, 9),
  // The world, held up.
  globle: (c) => c.ball(12, 9, 8).cut(4, 9, 16).cut(12, 1, 1, 16).dent(8, 6, 2.2, 1.6).dent(15.5, 12, 2.4, 1.6).box(5, 15, 3, 5).box(16, 15, 3, 5).box(6, 18, 12, 3).box(9, 20, 6, 2).box(6, 22, 12, 2),
  // A gate between two lands.
  bordle: (c) => c.box(2, 2, 20, 22).gap(8, 12, 8, 12).hole(12, 12, 4, 4).cut(2, 5, 20).cut(6, 3, 12, 1).cut(4, 9, 2, 12).cut(18, 9, 2, 12).cut(11, 6, 2, 2),
  // Scales.
  magnitudle: (c) => c.box(11, 3, 2, 18).ball(12, 3, 2).box(3, 5, 18, 2).beam(4, 7, 2, 13, 1).beam(5, 7, 7, 13, 1).beam(18, 7, 16, 10, 1).beam(19, 7, 21, 10, 1).box(1, 14, 8, 2).box(2, 16, 6, 1).box(15, 11, 8, 2).box(16, 13, 6, 1).box(9, 20, 6, 2).box(6, 22, 12, 2).ball(5, 12.5, 2),
  // A disc thrower's target with the arrow in it.
  dartle: (c) => c.ball(11.5, 12, 10).dent(11.5, 12, 7.6).ball(11.5, 12, 5.6).dent(11.5, 12, 3.4).ball(11.5, 12, 1.6).box(5, 20, 3, 4).box(15, 20, 3, 4).beam(12, 11, 19, 4, 1).beam(12, 12, 20, 4, 1).box(19, 1, 2, 4).box(20, 3, 3, 2),
  // A tomb, and its keyhole.
  'escape-room': (c) => c.box(3, 8, 18, 16).box(5, 5, 14, 3).box(8, 2, 8, 3).cut(6, 9, 12, 15).box(7, 10, 10, 14).cut(12, 10, 1, 14).dent(12, 15, 2.2).cut(11, 16, 2, 4),
  // Twins.
  pairs: (c) => c.ball(6.5, 8, 5, 6).ball(17.5, 8, 5, 6).box(3, 12, 7, 12).box(14, 12, 7, 12).cut(4, 7, 2).cut(8, 7, 2).cut(15, 7, 2).cut(19, 7, 2).cut(5, 10, 4).cut(16, 10, 4).cut(6, 15, 1, 8).cut(17, 15, 1, 8).box(9, 16, 6, 3).cut(3, 4, 7).cut(14, 4, 7),
  // The eye that sees everything.
  glance: (c) => c.ball(12, 9, 11, 7).dent(12, 9.5, 8.6, 4.6).ball(12, 9.5, 4.2).dent(12, 9.5, 2).box(12, 8, 1, 1).box(8, 15, 3, 9).beam(13, 15, 17, 20, 2).box(17, 20, 4, 2).box(19, 18, 2, 3).box(6, 22, 12, 2),
  // A lyre: note after note.
  sequence: (c) => c.ball(12, 17, 9, 7).hole(12, 13, 5, 6).beam(4, 4, 4, 15, 3).beam(17, 4, 17, 15, 3).box(2, 2, 4, 3).box(18, 2, 4, 3).box(4, 6, 16, 2).box(8, 8, 1, 10).box(11, 8, 2, 10).box(15, 8, 1, 10).cut(9, 20, 6),
  // The one who asks riddles.
  trivia: (c) => c.box(3, 2, 10, 12).box(5, 1, 6, 1).box(2, 5, 12, 9).cut(5, 5, 2, 2).cut(9, 5, 2, 2).cut(6, 10, 4).cut(3, 6, 1, 8).cut(12, 6, 1, 8).box(4, 14, 10, 10).box(11, 14, 11, 10).ball(18, 15, 4, 4).box(1, 21, 10, 3).cut(4, 22, 1, 2).cut(7, 22, 1, 2).cut(14, 19, 1, 5).cut(5, 15, 6).cut(5, 17, 6).box(21, 12, 2, 5),
  // A beetle with something said on its back.
  nachshir: (c) => c.ball(12, 14, 9, 9).ball(12, 5, 5, 3.6).cut(4, 10, 16).cut(12, 10, 1, 13).box(1, 9, 3, 2).box(20, 9, 3, 2).box(1, 15, 3, 2).box(20, 15, 3, 2).box(2, 20, 4, 2).box(18, 20, 4, 2).cut(7, 13, 3).cut(7, 16, 3).cut(14, 13, 3).cut(14, 16, 3).cut(10, 4).cut(13, 4).box(8, 1, 2, 2).box(14, 1, 2, 2),
  'nachshir-english': (c) => c.ball(12, 9, 9, 8).box(4, 13, 16, 3).box(6, 16, 12, 2).box(7, 18, 2, 4).box(15, 18, 2, 4).box(11, 18, 2, 4).box(4, 22, 16, 2).cut(7, 7, 3, 3).cut(14, 7, 3, 3).cut(9, 12, 6).cut(5, 4, 14).cut(11, 1, 2, 3),
  // A ship, off somewhere.
  travle: (c) => c.box(11, 1, 2, 16).ball(12, 8, 8, 6).gap(3, 13, 18, 1).cut(5, 6, 14).cut(5, 10, 14).box(11, 13, 2, 3).box(2, 16, 20, 4).box(4, 20, 16, 2).box(6, 22, 12, 2).box(1, 12, 3, 5).box(20, 13, 3, 4).cut(6, 18).cut(9, 18).cut(12, 18).cut(15, 18).cut(18, 18),
  // A balloon with its basket.
  hangman: (c) => c.ball(12, 9, 8.4, 8.4).box(9, 16, 6, 2).beam(8, 16, 9, 20, 1).beam(15, 16, 14, 20, 1).box(8, 20, 8, 4).cut(8, 2, 1, 13).cut(15, 2, 1, 13).cut(12, 1, 1, 16).cut(4, 9, 16).cut(8, 22, 8),
  // A temple, somewhere.
  places: (c) => c.box(11, 1, 2, 1).box(8, 2, 8, 2).box(5, 4, 14, 2).box(2, 6, 20, 3).cut(8, 5, 8).cut(2, 8, 20).box(3, 9, 3, 11).box(8, 9, 3, 11).box(13, 9, 3, 11).box(18, 9, 3, 11).box(2, 20, 20, 2).box(1, 22, 22, 2).cut(4, 10, 1, 9).cut(9, 10, 1, 9).cut(14, 10, 1, 9).cut(19, 10, 1, 9),

  /* ---------- the challenges ---------- */
  'skill:clean': (c) => c.beam(7, 2, 3, 8, 2).beam(3, 8, 3, 14, 2).beam(3, 14, 7, 20, 2).box(7, 2, 1, 20).box(2, 10, 18, 2).beam(19, 7, 22, 10, 1).beam(19, 8, 21, 10, 2).beam(21, 11, 19, 13, 1).box(20, 9, 2, 4).box(9, 12, 3, 10).box(5, 22, 11, 2).cut(10, 13, 1, 8),
  'skill:hard': (c) => c.beam(12, 2, 3, 23, 2).ball(12, 23, 10, 20).gap(1, 1, 7, 7).gap(16, 1, 7, 7).gap(1, 8, 4, 4).gap(19, 8, 4, 4).cut(9, 9, 2).cut(11, 10, 2).cut(13, 9, 2).cut(8, 15, 1, 6).cut(14, 13, 1, 8).cut(17, 17, 1, 5).box(12, 1, 1, 3).box(13, 1, 4, 2),
  'skill:streak': (c) => c.ball(12, 7, 5, 6).box(11, 1, 2, 3).box(15, 3, 2, 3).dent(12, 8.5, 2.2, 3).box(5, 12, 14, 2).box(6, 14, 12, 2).box(8, 16, 8, 2).box(10, 17, 4, 5).box(6, 22, 12, 2).cut(11, 17, 1, 5),
  'skill:daily': (c) => c.ball(12, 17, 11, 4).cut(4, 17, 2).cut(18, 17, 2).cut(8, 19, 2).cut(15, 19, 2).beam(6, 15, 15, 3, 2).box(13, 4, 3, 13).cut(13, 9, 1, 8).box(7, 20, 10, 2).box(5, 22, 14, 2),
  'skill:duel': (c) => c.ball(12, 10, 8, 8).box(4, 10, 16, 10).gap(8, 15, 8, 9).cut(6, 10, 5, 2).cut(13, 10, 5, 2).cut(11, 10, 2, 7).box(11, 10, 2, 5).box(10, 1, 4, 4).box(7, 2, 10, 2).cut(5, 7, 14).box(5, 20, 4, 4).box(15, 20, 4, 4),
  'skill:wide': (c) => c.ball(12, 10, 9).hole(12, 10, 6.6).box(11, 1, 2, 19).box(3, 9, 18, 2).beam(6, 4, 17, 15, 1).beam(17, 4, 6, 15, 1).ball(12, 10, 2.6).dent(12, 10, 1).box(8, 19, 8, 3).box(5, 22, 14, 2),

  /* ---------- the sets ---------- */
  'set:cosmos': (c) => c.ball(12, 9, 5, 8).box(7, 9, 10, 9).box(3, 14, 4, 6).box(17, 14, 4, 6).box(4, 12, 3, 2).box(17, 12, 3, 2).dent(12, 9, 2.4).box(11, 8, 1, 1).cut(7, 14, 10).box(9, 18, 6, 2).box(8, 20, 8, 1).box(6, 21, 12, 3).cut(9, 21, 1, 3).cut(14, 21, 1, 3),
  'set:pirates': (c) => c.ball(12, 9, 9, 8).box(7, 14, 10, 6).dent(8.5, 10, 2.5).dent(15.5, 10, 2.5).cut(11, 13, 2, 2).cut(9, 17, 1, 3).cut(12, 17, 1, 3).cut(15, 17, 1, 3).beam(2, 19, 21, 22, 2).beam(20, 19, 2, 22, 2).cut(4, 5, 16),
  'set:wizards': (c) => c.box(14, 1, 3, 2).box(12, 2, 4, 3).box(10, 5, 6, 4).box(8, 9, 8, 4).box(7, 13, 10, 5).box(1, 18, 22, 3).box(3, 21, 18, 3).cut(7, 15, 10).cut(11, 14, 3, 3).cut(10, 7, 2).cut(13, 10, 2),
  'set:glow': (c) => c.ball(12, 10, 9).cut(3, 7, 18).cut(3, 10, 18).cut(3, 13, 18).cut(8, 1, 1, 18).cut(12, 1, 1, 18).cut(16, 1, 1, 18).box(11, 19, 2, 3).box(6, 22, 12, 2),
  // A stone lantern, as in a garden.
  'set:lanterns': (c) => c.box(11, 1, 2, 2).box(9, 3, 6, 1).box(6, 4, 12, 2).box(3, 6, 18, 2).box(2, 7, 2, 2).box(20, 7, 2, 2).box(6, 8, 12, 7).cut(8, 9, 3, 5).cut(13, 9, 3, 5).box(4, 15, 16, 2).box(9, 17, 6, 5).box(5, 22, 14, 2),
  'set:royals': (c) => c.box(3, 6, 3, 14).box(18, 6, 3, 14).box(10, 4, 4, 16).box(6, 11, 12, 9).ball(4.5, 4.5, 2).ball(12, 3, 2.2).ball(19.5, 4.5, 2).beam(6, 9, 9, 12, 1).beam(17, 9, 14, 12, 1).box(3, 20, 18, 4).cut(3, 19, 18).dent(12, 15, 2).cut(6, 21, 2, 2).cut(16, 21, 2, 2).cut(11, 21, 2, 2),

  /* ---------- leagues, seasons and the story ---------- */
  // A wreath of leaves.
  league: (c) => c.ball(12, 12, 10.6).hole(12, 12, 6).gap(9, 1, 6, 6).cut(4, 7, 3).cut(2, 11, 3).cut(3, 15, 3).cut(6, 18, 2, 2).cut(17, 7, 3).cut(19, 11, 3).cut(18, 15, 3).cut(16, 18, 2, 2).box(9, 20, 6, 4).cut(11, 21, 2, 2).ball(12, 12, 3),
  season: (c) => c.box(5, 2, 14, 2).ball(12, 6, 7, 8).gap(3, 1, 18, 1).box(1, 4, 5, 2).box(1, 4, 2, 6).box(2, 9, 5, 2).box(18, 4, 5, 2).box(21, 4, 2, 6).box(17, 9, 5, 2).box(10, 13, 4, 6).box(7, 19, 10, 2).box(5, 21, 14, 3).dent(12, 7, 2.6).ball(12, 7, 1.2).cut(7, 22, 10),
  'story:0': (c) => c.box(3, 3, 5, 21).box(16, 3, 5, 21).box(2, 1, 20, 4).box(1, 5, 7, 2).box(16, 5, 7, 2).box(8, 8, 8, 16).cut(8, 8, 8, 1).cut(11, 9, 2, 15).box(9, 15, 1, 2).cut(5, 9, 1, 12).cut(18, 9, 1, 12).cut(6, 2, 12),
  'story:1': (c) => c.box(11, 1, 2, 7).ball(12, 8, 4, 3).beam(8, 9, 3, 14, 3).beam(3, 14, 6, 21, 3).beam(13, 9, 18, 14, 3).beam(18, 14, 15, 21, 3).box(11, 10, 2, 9).box(7, 22, 10, 2).cut(10, 7, 4).ball(12, 20, 3),
  'story:2': (c) => c.ball(12, 6, 2, 5).box(11, 2, 1, 2).box(9, 10, 6, 12).cut(13, 11, 1, 5).cut(10, 13, 1, 4).box(4, 20, 16, 2).box(6, 22, 12, 2).box(18, 16, 4, 2).box(20, 16, 2, 5),
  'story:3': (c) => c.beam(14, 1, 7, 11, 4).box(6, 10, 12, 4).beam(13, 13, 7, 22, 4).gap(1, 1, 5, 9).cut(13, 5, 1, 3).cut(9, 12, 7).box(5, 22, 12, 2),
  'story:4': (c) => c.box(11, 1, 2, 3).ball(12, 11, 7, 8).box(5, 11, 14, 6).box(3, 17, 18, 3).ball(12, 21, 2.4).cut(5, 15, 14).cut(8, 7, 1, 7).box(1, 22, 22, 2),
  'story:5': (c) => c.box(10, 1, 4, 22).box(1, 10, 22, 4).beam(4, 4, 17, 17, 3).beam(17, 4, 4, 17, 3).ball(12, 12, 7.4).dent(12, 12, 4).ball(12, 12, 2.4).box(6, 22, 12, 2),
};
export const statueIds = Object.keys(SHAPES);

/** Light, face, shade, dark, carved. By how far it got: bronze, marble, gold, Krazy. */
const CUT_FROM = [
  ['#9a95ad', '#7b7592', '#635d7a', '#4a4560', '#2c2840'],
  ['#f2bd8e', '#c9834f', '#a5653a', '#7d4522', '#4a230d'],
  ['#ffffff', '#dfe6ff', '#b9c4e6', '#8f9cc6', '#525f92'],
  ['#fff3a6', '#ffd23f', '#e9a81b', '#b87900', '#704200'],
  ['#ffd0ea', '#ff5ca8', '#d93a8c', '#a01a6a', '#560b47'],
] as const;
const ROCK = ['#cbc3e2', '#a198c4', '#8078a8', '#5d5487', '#3b3362'] as const, INK = '#120a34', MOSS = ['#5fc38a', '#2f8f68'] as const;

/** Every dot of it, row by row; null is air. */
export function statueDots(id: string, tier: number): readonly (string | null)[] {
  const { w, h } = STATUE, out = new Array<string | null>(w * h).fill(null), c = new Chisel(), from = CUT_FROM[Math.max(0, Math.min(4, tier))]!;
  (SHAPES[id] ?? SHAPES.league!)(c);
  const at = (x: number, y: number) => x >= 0 && x < w && y >= 0 && y < H && c.mask[y * w + x] === 1, carved = (x: number, y: number) => at(x, y) && c.cuts[y * w + x] === 1;
  let seed = 7;
  for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!at(x, y)) {
        if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) out[i] = INK;
        continue;
      }
      if (carved(x, y)) {
        out[i] = from[4];
        continue;
      }
      // The light comes from above on the left; what is carved catches it on its far edge.
      const lit = !at(x, y - 1) || !at(x - 1, y) || carved(x, y - 1) || carved(x - 1, y), dim = (!at(x + 1, y) && at(x - 1, y)) || (y < H - 1 && !at(x, y + 1)), deep = !at(x + 2, y) && at(x - 1, y);
      const worn = (x * 73 + y * 151 + seed) % 29 === 0;
      out[i] = dim ? from[3] : lit ? from[0] : deep ? from[2] : worn ? from[2] : from[1];
    }
  // The base: a slab, a fluted drum and a step, with the plate that says how far.
  const rock = (x: number, y: number, n: number, kind: 'slab' | 'drum') => {
    for (let k = 0; k < n; k++) out[y * w + x + k] = kind === 'slab' ? (k === 0 ? ROCK[0] : k > n - 3 ? ROCK[2] : ROCK[1]) : k % 3 === 2 ? ROCK[3] : k > n * 0.66 ? ROCK[2] : k < 2 ? ROCK[0] : ROCK[1];
    (out[y * w + x - 1] = INK), (out[y * w + x + n] = INK);
  };
  for (let x = 2; x < 22; x++) out[24 * w + x] = ROCK[0];
  (out[24 * w + 1] = INK), (out[24 * w + 22] = INK);
  rock(2, 25, 20, 'slab');
  for (const y of [26, 27, 28]) rock(4, y, 16, 'drum');
  rock(2, 29, 20, 'slab'), rock(1, 30, 22, 'slab');
  for (let x = 1; x < 23; x++) out[31 * w + x] = INK;
  for (const y of [26, 27, 28]) for (let x = 9; x < 15; x++) out[y * w + x] = y === 26 ? from[0] : y === 28 ? from[3] : from[1];
  // Years in the open: moss on the base, and a crack.
  for (const [n, [x, y]] of ([[2, 30], [3, 30], [3, 29], [20, 30], [19, 30], [4, 28], [18, 25], [19, 25]] as const).entries()) if (((seed >> n) & 1) === 1 || n < 2) out[y * w + x] = MOSS[n % 2]!;
  const cx = 15 + (seed % 3);
  (out[29 * w + cx] = ROCK[4]), (out[30 * w + cx + 1] = ROCK[4]), (out[30 * w + cx] = ROCK[3]);
  return out;
}
const made = new Map<string, string>();
/** The picture itself. */
export function statueUrl(id: string, tier: number): string {
  const key = `${id}:${tier}`, had = made.get(key);
  if (had) return had;
  const el = document.createElement('canvas'), g = ((el.width = STATUE.w), (el.height = STATUE.h), el.getContext('2d'));
  if (!g) return '';
  statueDots(id, tier).forEach((c, i) => c && ((g.fillStyle = c), g.fillRect(i % STATUE.w, Math.floor(i / STATUE.w), 1, 1)));
  const url = el.toDataURL();
  made.set(key, url);
  return url;
}
