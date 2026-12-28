import { boxOf, CELLS, colOf, rowOf } from './grid';

/*
 * Rates a sudoku by the hardest step a person needs, solving it the way people do:
 *   1  a square or a digit with one place left
 *   2  locked candidates (a digit confined to one line of a box, or one box of a line)
 *   3  pairs and triples, naked or hidden
 *   4  X-Wing or XY-Wing
 *   5  anything beyond: not dealt, since it comes down to guessing
 */
export type Technique = 1 | 2 | 3 | 4 | 5;

const UNITS: readonly (readonly number[])[] = (() => {
  const units: number[][] = Array.from({ length: 27 }, () => []);
  for (let c = 0; c < CELLS; c++) units[rowOf(c)]!.push(c), units[9 + colOf(c)]!.push(c), units[18 + boxOf(c)]!.push(c);
  return units;
})();
const PEERS: readonly ReadonlySet<number>[] = Array.from({ length: CELLS }, (_, c) => new Set(UNITS.filter((u) => u.includes(c)).flat().filter((x) => x !== c)));
const count = (m: number) => {
  let n = 0;
  for (; m; m &= m - 1) n++;
  return n;
};

export function rateSudoku(givens: readonly number[]): { technique: Technique; steps: number } {
  const grid = givens.slice();
  const cand = new Array<number>(CELLS).fill(0);
  for (let c = 0; c < CELLS; c++) {
    if (grid[c]) continue;
    let m = 0x1ff;
    for (const p of PEERS[c]!) if (grid[p]) m &= ~(1 << (grid[p]! - 1));
    cand[c] = m;
  }
  const put = (c: number, bit: number) => {
    grid[c] = Math.log2(bit) + 1;
    cand[c] = 0;
    for (const p of PEERS[c]!) cand[p]! &= ~bit;
  };
  const drop = (cells: Iterable<number>, bits: number) => {
    let hit = false;
    for (const c of cells) if (cand[c]! & bits) (cand[c]! &= ~bits), (hit = true);
    return hit;
  };

  const singles = () => {
    for (let c = 0; c < CELLS; c++) if (cand[c] && count(cand[c]!) === 1) return put(c, cand[c]!), true;
    for (const u of UNITS)
      for (let b = 1; b < 512; b <<= 1) {
        const at = u.filter((c) => cand[c]! & b);
        if (at.length === 1) return put(at[0]!, b), true;
      }
    return false;
  };
  const locked = () => {
    for (let i = 0; i < 27; i++)
      for (let b = 1; b < 512; b <<= 1) {
        const at = UNITS[i]!.filter((c) => cand[c]! & b);
        if (at.length < 2 || at.length > 3) continue;
        for (let j = 0; j < 27; j++) {
          if (j === i || i >= 18 === j >= 18) continue;
          if (at.every((c) => UNITS[j]!.includes(c)) && drop(UNITS[j]!.filter((c) => !at.includes(c)), b)) return true;
        }
      }
    return false;
  };
  const subsets = () => {
    for (const u of UNITS) {
      const open = u.filter((c) => cand[c]);
      for (const size of [2, 3]) {
        if (open.length <= size) continue;
        const pick = (from: number, got: number[]): boolean => {
          if (got.length === size) {
            const m = got.reduce((x, c) => x | cand[c]!, 0);
            if (count(m) === size && drop(open.filter((c) => !got.includes(c)), m)) return true;
            // Hidden: these digits live nowhere else in the unit.
            const others = open.filter((c) => !got.includes(c)).reduce((x, c) => x | cand[c]!, 0);
            const own = m & ~others;
            return count(own) === size && drop(got, 0x1ff & ~own);
          }
          for (let i = from; i < open.length; i++) if (pick(i + 1, [...got, open[i]!])) return true;
          return false;
        };
        if (pick(0, [])) return true;
      }
    }
    return false;
  };
  const wings = () => {
    for (let b = 1; b < 512; b <<= 1)
      for (const [from, cross] of [[0, colOf], [9, rowOf]] as const) {
        const lines = Array.from({ length: 9 }, (_, i) => UNITS[from + i]!.filter((c) => cand[c]! & b)).filter((l) => l.length === 2);
        for (let i = 0; i < lines.length; i++)
          for (let j = i + 1; j < lines.length; j++) {
            const [a, z] = [lines[i]!, lines[j]!];
            if (cross(a[0]!) !== cross(z[0]!) || cross(a[1]!) !== cross(z[1]!)) continue;
            const keep = [...a, ...z];
            const hit = Array.from({ length: CELLS }, (_, c) => c).filter((c) => !keep.includes(c) && (cross(c) === cross(a[0]!) || cross(c) === cross(a[1]!)));
            if (drop(hit, b)) return true;
          }
      }
    const two = Array.from({ length: CELLS }, (_, c) => c).filter((c) => count(cand[c]!) === 2);
    for (const pivot of two)
      for (const x of two)
        for (const y of two) {
          if (x >= y || x === pivot || y === pivot || !PEERS[pivot]!.has(x) || !PEERS[pivot]!.has(y)) continue;
          const shared = cand[x]! & cand[y]!;
          if (count(shared) !== 1 || shared & cand[pivot]! || (cand[x]! | cand[y]! | cand[pivot]!) !== (cand[pivot]! | shared)) continue;
          if (cand[x] === cand[y]) continue;
          if (drop([...PEERS[x]!].filter((c) => c !== pivot && PEERS[y]!.has(c)), shared)) return true;
        }
    return false;
  };

  let technique: Technique = 1, steps = 0;
  const tools: [Technique, () => boolean][] = [[1, singles], [2, locked], [3, subsets], [4, wings]];
  while (grid.some((v) => !v)) {
    const used = tools.find(([, run]) => run());
    if (!used) return { technique: 5, steps };
    if (used[0] > 1) steps++;
    if (used[0] > technique) technique = used[0];
  }
  return { technique, steps };
}
