import type { Rng } from "@krazy/game-sdk";
import type { Arrow } from "./arrow";

/*
 * Full arrowword fill, the way a printed תשחץ looks: every square is a letter or a clue square,
 * nothing is left blank. Squares are decided in reading order. Each maximal run of letters,
 * across or down, is either a single letter (crossed by a word the other way) or a word from
 * the dictionary. Clue squares go wherever a run has to end, and afterwards every word is given
 * a clue square next to its first letter, at most two per square, with no clue square unused.
 * Column 0 is the right-hand edge: across runs go with rising columns.
 */

interface Node {
  readonly next: Map<string, Node>;
  word: boolean;
  /** Fewest further letters to complete a word (0 if this is one). */
  depth: number;
}

export interface Trie {
  readonly root: Node;
}

export function buildTrie(words: Iterable<string>): Trie {
  const root: Node = { next: new Map(), word: false, depth: Infinity };
  for (const w of words) {
    let n = root;
    for (const ch of w) {
      let m = n.next.get(ch);
      if (!m)
        n.next.set(ch, (m = { next: new Map(), word: false, depth: Infinity }));
      n = m;
    }
    n.word = true;
  }
  const depth = (n: Node): number => {
    let d = n.word ? 0 : Infinity;
    for (const m of n.next.values()) d = Math.min(d, depth(m) + 1);
    return (n.depth = d);
  };
  depth(root);
  return { root };
}

export interface FilledWord {
  readonly word: string;
  readonly r: number;
  readonly c: number;
  readonly dir: "across" | "down";
  readonly clueAt: readonly [number, number];
  readonly arrow: Arrow;
}

const CLUE = "#";

interface Snapshot {
  readonly g: string[];
  readonly aNode: (Node | null)[];
  readonly dNode: (Node | null)[];
  readonly used: Set<string>;
  score: number;
}

/** Where the clue of a run starting at (r, c) may sit, with the arrow it needs. */
function spots(
  r: number,
  c: number,
  dir: "across" | "down",
): [number, number, Arrow][] {
  return dir === "across"
    ? [
        [r, c - 1, "w"],
        [r - 1, c, "sw"],
        [r + 1, c, "nw"],
      ]
    : [
        [r - 1, c, "s"],
        [r, c - 1, "ws"],
        [r, c + 1, "es"],
      ];
}

/**
 * Gives every run a clue square: each run exactly one, each clue square one or two. Solved as a
 * flow with lower bounds (Dinic). Returns, per run, the index of its spot, or null if impossible.
 */
function assignSpots(
  runs: { cands: number[] }[],
  clueCount: number,
  mustUse: (k: number) => boolean = () => true,
): number[] | null {
  // Nodes: s, t, runs, clue squares, S', T'.
  const R = runs.length,
    K = clueCount;
  const s = 0,
    t = 1,
    run0 = 2,
    clue0 = 2 + R,
    S = 2 + R + K,
    T = S + 1,
    N = T + 1;
  const head = new Array<number>(N).fill(-1);
  const to: number[] = [],
    cap: number[] = [],
    nxt: number[] = [];
  const add = (u: number, v: number, c: number) => {
    (to.push(v), cap.push(c), nxt.push(head[u]!), (head[u] = to.length - 1));
    (to.push(u), cap.push(0), nxt.push(head[v]!), (head[v] = to.length - 1));
    return to.length - 2;
  };
  const excess = new Array<number>(N).fill(0);
  // s→run: exactly 1 (lower 1, upper 1).
  for (let i = 0; i < R; i++) ((excess[run0 + i]! += 1), (excess[s]! -= 1));
  const runEdges: number[][] = [];
  runs.forEach((run, i) => {
    runEdges.push(run.cands.map((k) => add(run0 + i, clue0 + k, 1)));
  });
  // clue→t: lower 1, upper 2.
  // (Mid-search, a clue square may still get its run later: then only the upper bound holds.)
  for (let k = 0; k < K; k++) {
    if (mustUse(k))
      (add(clue0 + k, t, 1), (excess[t]! += 1), (excess[clue0 + k]! -= 1));
    else add(clue0 + k, t, 2);
  }
  add(t, s, 1 << 20);
  let need = 0;
  for (let v = 0; v < N - 2; v++) {
    if (excess[v]! > 0) (add(S, v, excess[v]!), (need += excess[v]!));
    else if (excess[v]! < 0) add(v, T, -excess[v]!);
  }
  // Dinic.
  const level = new Array<number>(N);
  const it = new Array<number>(N);
  const bfs = () => {
    level.fill(-1);
    level[S] = 0;
    const q = [S];
    for (let qi = 0; qi < q.length; qi++) {
      const u = q[qi]!;
      for (let e = head[u]!; e !== -1; e = nxt[e]!)
        if (cap[e]! > 0 && level[to[e]!] === -1)
          ((level[to[e]!] = level[u]! + 1), q.push(to[e]!));
    }
    return level[T] !== -1;
  };
  const dfs = (u: number, f: number): number => {
    if (u === T) return f;
    for (; it[u] !== -1; it[u] = nxt[it[u]!]!) {
      const e = it[u]!,
        v = to[e]!;
      if (cap[e]! > 0 && level[v] === level[u]! + 1) {
        const d = dfs(v, Math.min(f, cap[e]!));
        if (d > 0) {
          cap[e]! -= d;
          cap[e ^ 1]! += d;
          return d;
        }
      }
    }
    return 0;
  };
  let flow = 0;
  while (bfs()) {
    for (let v = 0; v < N; v++) it[v] = head[v]!;
    let f: number;
    while ((f = dfs(S, 1 << 20)) > 0) flow += f;
  }
  if (flow !== need) return null;
  return runEdges.map((edges, i) => {
    const used = edges.findIndex((e) => cap[e] === 0);
    return used;
  });
}

export interface FillOptions {
  readonly rows: number;
  readonly cols: number;
  readonly trie: Trie;
  /** Chance of trying a clue square before letters, for varied layouts. */
  readonly clueFirst?: number;
  /** Partial grids kept per row, rows sampled per grid, and steps spent on each. */
  readonly width?: number;
  readonly perState?: number;
  readonly rowBudget?: number;
}

/** One attempt at a full fill; null if the budget runs out first. */
export function fillGrid(rng: Rng, o: FillOptions): FilledWord[] | null {
  const { rows: R, cols: C, trie } = o;
  const clueFirst = o.clueFirst ?? 0.18;
  let g: string[] = new Array(R * C).fill("");
  let aNode: (Node | null)[] = new Array(R * C).fill(null);
  let dNode: (Node | null)[] = new Array(R * C).fill(null);
  let used = new Set<string>();
  let steps = 0;
  let rowBudget = 0;
  let out: Snapshot[] = [];
  let want = 0;
  let rowEnd = 0;
  const isL = (i: number) => g[i] !== "" && g[i] !== CLUE;

  const runText = (i: number, step: number, stop: (j: number) => boolean) => {
    let s = "";
    for (let j = i; !stop(j) && isL(j); j -= step) s = g[j] + s;
    return s;
  };
  const acrossRun = (r: number, c: number) =>
    runText(r * C + c, 1, (j) => j < r * C);
  const downRun = (r: number, c: number) => runText(r * C + c, C, (j) => j < 0);

  /** A run that just ended (at cell r,c going back): fine if 0–1 letters, or an unused word. */
  const closes = (
    node: Node | null,
    len: number,
    text: () => string,
  ): string | null | false => {
    if (len <= 1) return null;
    if (!node?.word) return false;
    const w = text();
    return used.has(w) ? false : w;
  };

  const lenBack = (i: number, step: number, rowStart: number) => {
    let n = 0;
    for (let j = i; j >= rowStart && j >= 0 && isL(j); j -= step) n++;
    return n;
  };

  /** A letter whose runs both ways are single letters has no clue: not allowed. */
  const isolated = (r: number, c: number) => {
    const i = r * C + c;
    if (!isL(i)) return false;
    const left = c > 0 && isL(i - 1),
      right = c < C - 1 && isL(i + 1);
    const up = r > 0 && isL(i - C),
      down = r < R - 1 && isL(i + C);
    return !left && !right && !up && !down;
  };

  const isC = (r: number, c: number) =>
    r >= 0 && c >= 0 && r < R && c < C && g[r * C + c] === CLUE;
  const L = (r: number, c: number) =>
    r >= 0 && c >= 0 && r < R && c < C && isL(r * C + c);

  /** Can the across run starting at (r, c) still get a clue square? (r+1, c) may be undecided. */
  const acrossClued = (r: number, c: number, pending: boolean) =>
    isC(r, c - 1) || isC(r - 1, c) || isC(r + 1, c) || (pending && r + 1 < R);
  const downClued = (r: number, c: number) =>
    isC(r - 1, c) || isC(r, c - 1) || isC(r, c + 1);

  /** Does the clue square at (r, c) have any run it could serve? Needs rows up to r+2 decided. */
  const useful = (r: number, c: number) => {
    const startsAcross = (rr: number, cc: number) =>
      L(rr, cc) && !L(rr, cc - 1) && L(rr, cc + 1);
    const startsDown = (rr: number, cc: number) =>
      L(rr, cc) && !L(rr - 1, cc) && L(rr + 1, cc);
    return (
      startsAcross(r, c + 1) ||
      startsDown(r + 1, c) ||
      startsAcross(r + 1, c) ||
      startsAcross(r - 1, c) ||
      startsDown(r, c + 1) ||
      startsDown(r, c - 1)
    );
  };

  // Tri-state view for pruning: a square still undecided may yet become anything.
  const maybeL = (r: number, c: number) =>
    r >= 0 && c >= 0 && r < R && c < C && g[r * C + c] !== CLUE;
  const surelyL = (r: number, c: number) => L(r, c);
  /** Could the clue square at (r, c) still end up serving some run? */
  const couldServe = (r: number, c: number) => {
    const across = (rr: number, cc: number) =>
      maybeL(rr, cc) && !surelyL(rr, cc - 1) && maybeL(rr, cc + 1);
    const down = (rr: number, cc: number) =>
      maybeL(rr, cc) && !surelyL(rr - 1, cc) && maybeL(rr + 1, cc);
    return (
      across(r, c + 1) ||
      down(r + 1, c) ||
      across(r + 1, c) ||
      across(r - 1, c) ||
      down(r, c + 1) ||
      down(r, c - 1)
    );
  };
  const neighbourhoodOk = (r: number, c: number) => {
    for (let rr = r - 2; rr <= r; rr++)
      for (let cc = c - 2; cc <= c + 2; cc++)
        if (isC(rr, cc) && !couldServe(rr, cc)) return false;
    return true;
  };

  /** Checks once a row is complete (i is the first square of the next row). */
  const rowDone = (i: number) => {
    const r = i / C;
    if (r >= 2 && !partialOk(i)) return false;
    if (r >= 3)
      for (let cc = 0; cc < C; cc++)
        if (isC(r - 3, cc) && !useful(r - 3, cc)) return false;
    return true;
  };

  /** Fills the row holding square i; every complete row found is kept, up to `want`. */
  const solve = (i: number): boolean => {
    if (++steps > rowBudget) return true;
    if (i === rowEnd) {
      if (!(i === R * C ? finalOk() : rowDone(i))) return false;
      out.push({
        g: g.slice(),
        aNode: aNode.slice(),
        dNode: dNode.slice(),
        used: new Set(used),
        score: 0,
      });
      return out.length >= want;
    }
    const r = Math.floor(i / C),
      c = i % C;
    // In the last rows, keep checking that every run can still get a clue.
    if (r >= R - 2 && c > 0 && !partialOk(i)) return false;
    // Along the bottom row, clue squares behind us are settled too.
    if (r === R - 1) {
      for (const [rr, cc] of [
        [R - 3, c - 2],
        [R - 2, c - 2],
        [R - 1, c - 3],
      ] as const)
        if (rr >= 0 && cc >= 0 && isC(rr, cc) && !useful(rr, cc)) return false;
    }
    const leftL = c > 0 && isL(i - 1);
    const upL = r > 0 && isL(i - C);
    const aBase = leftL ? aNode[i - 1]! : trie.root;
    const dBase = upL ? dNode[i - C]! : trie.root;
    const aLen = leftL ? lenBack(i - 1, 1, r * C) : 0;
    const dLen = upL ? lenBack(i - C, C, 0) : 0;

    // Letters that keep both runs on a path to a word.
    const letters: string[] = [];
    for (const [ch, an] of aBase.next) {
      const dn = dBase.next.get(ch);
      if (!dn) continue;
      // At an edge the run ends here, so it must be a whole word (or one letter).
      if (c === C - 1 && aLen + 1 >= 2 && !an.word) continue;
      if (r === R - 1 && dLen + 1 >= 2 && !dn.word) continue;
      // The word must still be able to finish before the edge.
      if (!an.word && an.depth > C - 1 - c && aLen + 1 >= 2) continue;
      if (!dn.word && dn.depth > R - 1 - r && dLen + 1 >= 2) continue;
      letters.push(ch);
    }
    // Letters that leave the most ways forward first, with a little noise.
    const room = new Map(
      letters.map((ch) => [
        ch,
        Math.log(1 + aBase.next.get(ch)!.next.size) +
          Math.log(1 + dBase.next.get(ch)!.next.size) +
          rng.next() * 1.5,
      ]),
    );
    letters.sort((x, y) => room.get(y)! - room.get(x)!);
    // The top row and the right-hand column are mostly clue squares, as in print.
    const p = r === 0 || c === 0 ? 0.7 : clueFirst;
    const options: string[] =
      rng.next() < p ? [CLUE, ...letters] : [...letters, CLUE];

    for (const opt of options) {
      const added: string[] = [];
      let ok = true;
      if (opt === CLUE) {
        // No clusters: a clue square beside and above another serves too little.
        // (Along the top row and the right-hand column, rows of clue squares are the norm.)
        if (r > 0 && c > 0 && r < R - 1) {
          if (isC(r - 1, c) && isC(r, c - 1) && r > 1 && c > 1) ok = false;
          if (isC(r, c - 1) && isC(r, c - 2)) ok = false;
          if (isC(r - 1, c) && isC(r - 2, c)) ok = false;
        }
        // The runs to the left and above end here.
        const a = closes(leftL ? aNode[i - 1]! : null, aLen, () =>
          acrossRun(r, c - 1),
        );
        const d = closes(upL ? dNode[i - C]! : null, dLen, () =>
          downRun(r - 1, c),
        );
        if (a === false || d === false || (a && d && a === d)) ok = false;
        // The letter above can't be left with no word through it.
        if (ok && r > 0 && upL && dLen === 1) {
          const u = i - C;
          const lOk = c > 0 && isL(u - 1),
            rOk = c < C - 1 && isL(u + 1);
          if (!lOk && !rOk) ok = false;
        }
        // In the bottom row the letter to the left loses its last neighbour.
        if (
          ok &&
          r === R - 1 &&
          c > 0 &&
          isL(i - 1) &&
          !isL(i - 1 - C) &&
          !(c > 1 && isL(i - 2))
        )
          ok = false;
        if (ok) for (const w of [a, d]) if (w) (used.add(w), added.push(w));
        if (ok) g[i] = CLUE;
      } else {
        g[i] = opt;
        aNode[i] = aBase.next.get(opt)!;
        dNode[i] = dBase.next.get(opt)!;
        // The bottom-left corner letter needs a neighbour already.
        if (r === R - 1 && c === C - 1 && !leftL && !upL) ok = false;
        // A run that reaches two letters needs a clue square at its start.
        if (aLen === 1 && !acrossClued(r, c - 1, true)) ok = false;
        if (dLen === 1 && !downClued(r - 1, c)) ok = false;
        // The across run above, starting here, has lost its last chance of a clue below it.
        if (
          ok &&
          L(r - 1, c) &&
          !L(r - 1, c - 1) &&
          L(r - 1, c + 1) &&
          !acrossClued(r - 1, c, false)
        )
          ok = false;
        // Words completed by reaching an edge.
        const ends: string[] = [];
        if (c === C - 1 && aLen + 1 >= 2) ends.push(acrossRun(r, c));
        if (r === R - 1 && dLen + 1 >= 2) ends.push(downRun(r, c));
        for (const w of ends) {
          if (used.has(w)) ok = false;
          else (used.add(w), added.push(w));
        }
      }
      if (ok && !neighbourhoodOk(r, c)) ok = false;
      const done = ok && solve(i + 1);
      for (const w of added) used.delete(w);
      g[i] = "";
      aNode[i] = dNode[i] = null;
      if (done || steps > rowBudget) return true;
    }
    return false;
  };

  /** Runs of two or more letters starting above row upTo, with their possible clue squares. */
  const at = (r: number, c: number) =>
    Math.min(r, R - 1) * C + Math.min(c, C - 1);
  /**
   * Runs of two or more letters, with their possible clue squares. Mid-search (before = the
   * first undecided square) only runs whose start, second letter and clue squares are all
   * decided are taken.
   */
  const collectRuns = (before = R * C) => {
    const runs: {
      word: string;
      r: number;
      c: number;
      dir: "across" | "down";
    }[] = [];
    for (let r = 0; r < R; r++)
      for (let c = 0; c < C; c++) {
        const i = r * C + c;
        if (i >= before) break;
        if (!isL(i)) continue;
        if (
          (c === 0 || !isL(i - 1)) &&
          c < C - 1 &&
          isL(i + 1) &&
          at(r + 1, c) < before
        ) {
          let w = "";
          for (let k = c; k < C && isL(r * C + k); k++) w += g[r * C + k];
          runs.push({ word: w, r, c, dir: "across" });
        }
        if ((r === 0 || !isL(i - C)) && r < R - 1 && isL(i + C)) {
          let w = "";
          for (let k = r; k < R && isL(k * C + c); k++) w += g[k * C + c];
          runs.push({ word: w, r, c, dir: "down" });
        }
      }
    const clueIdx = new Map<number, number>();
    g.forEach((v, i) => v === CLUE && clueIdx.set(i, clueIdx.size));
    const cands = runs.map((run) =>
      spots(run.r, run.c, run.dir)
        .filter(
          ([rr, cc]) =>
            rr >= 0 && cc >= 0 && rr < R && cc < C && g[rr * C + cc] === CLUE,
        )
        .map(([rr, cc, arrow]) => ({
          k: clueIdx.get(rr * C + cc)!,
          rr,
          cc,
          arrow,
        })),
    );
    return { runs, cands, clueIdx };
  };

  /** Mid-search check that the decided runs can still all get clue squares. */
  const partialOk = (before: number) => {
    const { cands, clueIdx } = collectRuns(before);
    if (cands.some((x) => x.length === 0)) return false;
    // A clue square whose every possible run is decided must have one.
    const settled = new Set<number>();
    for (const [cell, k] of clueIdx) {
      const rr = Math.floor(cell / C),
        cc = cell % C;
      if (
        at(rr + 2, cc) < before &&
        at(rr + 1, cc + 1) < before &&
        at(rr, cc + 2) < before
      )
        settled.add(k);
    }
    return !!assignSpots(
      cands.map((x) => ({ cands: x.map((y) => y.k) })),
      clueIdx.size,
      (k) => settled.has(k),
    );
  };

  let result: FilledWord[] | null = null;
  const finalOk = (): boolean => {
    for (let r = 0; r < R; r++)
      for (let c = 0; c < C; c++) if (isolated(r, c)) return false;
    for (let r = 0; r < R; r++)
      for (let c = 0; c < C; c++) if (isC(r, c) && !useful(r, c)) return false;
    const { runs, cands, clueIdx } = collectRuns();
    if (cands.some((x) => x.length === 0)) return false;
    const pick = assignSpots(
      cands.map((x) => ({ cands: x.map((y) => y.k) })),
      clueIdx.size,
    );
    if (!pick || pick.some((p) => p < 0)) return false;
    result = runs.map((run, n) => {
      const s = cands[n]![pick[n]!]!;
      return { ...run, clueAt: [s.rr, s.cc] as const, arrow: s.arrow };
    });
    return true;
  };

  /** How promising a grid is after a row: open columns, density, and some noise for variety. */
  const score = (row: number) => {
    let v = 0;
    for (let c = 0; c < C; c++) {
      const i = row * C + c;
      if (!isL(i)) v += 1;
      else {
        const n = dNode[i]!;
        // Near the bottom, a column that can stop now is worth much more.
        v +=
          (n.word ? (row >= R - 3 ? 2 : 0.8) : 0) +
          Math.log(1 + n.next.size) * 0.45;
      }
    }
    let letters = 0;
    for (let i = 0; i < (row + 1) * C; i++) if (isL(i)) letters++;
    return v + letters * 0.12 + rng.next() * 0.8;
  };

  const load = (st: Snapshot) => {
    g = st.g.slice();
    aNode = st.aNode.slice();
    dNode = st.dNode.slice();
    used = new Set(st.used);
  };

  // Beam search, a row at a time: keep the most promising partial grids, not just one.
  let beam: Snapshot[] = [
    {
      g: g.slice(),
      aNode: aNode.slice(),
      dNode: dNode.slice(),
      used: new Set(),
      score: 0,
    },
  ];
  const width = o.width ?? 8;
  for (let row = 0; row < R; row++) {
    const next: Snapshot[] = [];
    for (const st of beam) {
      const found: Snapshot[] = [];
      const keys = new Set<string>();
      // Many short random dives give varied rows; one long dive gives near-copies.
      const dives = row === R - 1 ? (o.perState ?? 24) * 2 : (o.perState ?? 24);
      for (let k = 0; k < dives; k++) {
        load(st);
        out = [];
        want = 1;
        steps = 0;
        rowBudget = (o.rowBudget ?? 2500) * (row === R - 1 ? 3 : 1);
        rowEnd = (row + 1) * C;
        result = null;
        solve(row * C);
        if (row === R - 1 && result) return result;
        const snap = out[0];
        if (!snap) continue;
        const key = snap.g.slice(row * C, rowEnd).join("");
        if (keys.has(key)) continue;
        keys.add(key);
        found.push(snap);
      }
      for (const snap of found) {
        load(snap);
        snap.score = score(row);
        next.push(snap);
      }
    }
    if (!next.length) return null;
    next.sort((a, b) => b.score - a.score);
    // Keep the best, but no two identical rows.
    const seen = new Set<string>();
    beam = [];
    for (const st of next) {
      const key = st.g.slice(row * C, row * C + C).join("");
      if (seen.has(key) && seen.size < next.length) continue;
      seen.add(key);
      beam.push(st);
      if (beam.length >= width) break;
    }
  }
  return null;
}
