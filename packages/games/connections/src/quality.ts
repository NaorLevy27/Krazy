import type { Board, BoardLevel } from './boards/types';

/*
 * The quality gate every hand-built board passes before it can be dealt. It enforces the rules
 * good Connections editors follow: one solution only, real overlap between groups, false trails
 * that cannot be completed, and no group whose name gives its words away.
 */

/**
 * What each level demands of a board. Overlap is what makes a board hard, not rare words:
 * decoys are words that look as if they belong to another group, genuine ones really do fit
 * two groups and only elimination places them, traps are false trails of five or more words.
 */
export const LEVEL_RULES: Record<BoardLevel, { decoys: number; genuine: number; groupsWithDecoys: number; pressure: boolean }> = {
  // מאתגר: a few words that could go two ways, and at least one tricky group.
  3: { decoys: 2, genuine: 0, groupsWithDecoys: 2, pressure: false },
  // קשה: overlap in most groups, at least one word that only elimination places.
  4: { decoys: 3, genuine: 1, groupsWithDecoys: 2, pressure: false },
  // Krazy: overlap everywhere, two or more words that truly fit two groups, and pressure: a
  // false trail, a group with six candidates, or three words that belong in two places.
  5: { decoys: 4, genuine: 2, groupsWithDecoys: 3, pressure: true },
};

const WORD = /^[א-ת][א-ת'׳״" -]*$/;

/**
 * Counts the ways to split the sixteen words into four groups of four, where each group is one
 * of the candidate sets: the real groups (their words plus what genuinely also fits them) and any
 * false trails. A fair board has exactly one. Stops at `limit`.
 */
export function countSolutions(words: readonly string[], sets: readonly (readonly string[])[], limit = 2): number {
  const fits = words.map((w) => sets.map((set, i) => (set.includes(w) ? i : -1)).filter((i) => i >= 0));
  // Most constrained words first keeps the search tiny.
  const order = words.map((_, i) => i).sort((a, b) => fits[a]!.length - fits[b]!.length);
  const size = sets.map(() => 0);
  const at = new Array<number>(words.length).fill(-1);
  // Distinct splits only: the same four words under two labels are one answer.
  const splits = new Set<string>();
  const walk = (k: number): void => {
    if (splits.size >= limit) return;
    if (k === order.length) {
      if (!size.every((n) => n === 0 || n === 4)) return;
      const parts = sets.map((_, g) => words.filter((_, i) => at[i] === g).sort().join('|')).filter(Boolean);
      splits.add(parts.sort().join(' / '));
      return;
    }
    const i = order[k]!;
    for (const g of fits[i]!) {
      if (size[g]! >= 4) continue;
      size[g]!++;
      at[i] = g;
      walk(k + 1);
      size[g]!--;
    }
    at[i] = -1;
  };
  walk(0);
  return splits.size;
}

/** The candidate sets a solver could reasonably try on a board. */
export function candidateSets(b: Board): string[][] {
  return [...b.groups.map((g) => [...g.words, ...g.alsoFits]), ...b.traps.map((t) => [...t.words])];
}

export interface Ambiguity {
  /** Words that look as if they belong to a second group. */
  readonly decoys: number;
  /** Of those, words that really fit two groups: only elimination places them. */
  readonly genuine: number;
  readonly groupsWithDecoys: number;
  /** The most words that seem to fit one group (4 means no overlap at all). */
  readonly widest: number;
  readonly traps: number;
}

export function ambiguity(b: Board): Ambiguity {
  const decoyWords = new Set(b.groups.flatMap((g) => g.decoys));
  return {
    decoys: decoyWords.size,
    genuine: new Set(b.groups.flatMap((g) => g.alsoFits)).size,
    groupsWithDecoys: b.groups.filter((g) => g.decoys.length > 0).length,
    widest: Math.max(...b.groups.map((g) => g.words.length + g.decoys.length)),
    traps: b.traps.length,
  };
}

/** Every problem with a board; an empty list means it may be dealt. */
export function boardProblems(b: Board): string[] {
  const out: string[] = [];
  const say = (m: string) => out.push(`${b.id}: ${m}`);
  if (b.groups.length !== 4) say('needs four groups');
  const words = b.groups.flatMap((g) => g.words);
  if (new Set(words).size !== 16 || words.length !== 16) say('needs sixteen different words');
  for (const w of words) if (!WORD.test(w)) say(`"${w}" is not a Hebrew word`);
  for (const g of b.groups) {
    if (g.words.length !== 4) say(`"${g.name}" needs four words`);
    for (const w of g.words) if (g.name.includes(w)) say(`"${g.name}" gives away "${w}"`);
    for (const d of g.decoys) {
      if (!words.includes(d)) say(`decoy "${d}" of "${g.name}" is not on the board`);
      if (g.words.includes(d)) say(`decoy "${d}" is already in "${g.name}"`);
    }
  }
  const solutions = countSolutions(words, candidateSets(b));
  if (solutions !== 1) say(solutions === 0 ? 'has no solution' : 'has more than one solution');
  for (const t of b.traps) {
    const on = t.words.filter((w) => words.includes(w));
    if (on.length !== t.words.length) say(`trap "${t.name}" lists words not on the board`);
    // A trail of exactly four would be a fair second answer: a trap must be one too wide.
    if (on.length < 5) say(`trap "${t.name}" needs five or more words`);
    const homes = new Set(on.map((w) => b.groups.findIndex((g) => g.words.includes(w))));
    if (homes.size < 2) say(`trap "${t.name}" must cross groups`);
  }
  const a = ambiguity(b);
  const rule = LEVEL_RULES[b.level];
  if (a.decoys < rule.decoys) say(`only ${a.decoys} decoys, level ${b.level} needs ${rule.decoys}`);
  if (a.genuine < rule.genuine) say(`only ${a.genuine} words that fit two groups, level ${b.level} needs ${rule.genuine}`);
  if (a.groupsWithDecoys < rule.groupsWithDecoys) say(`only ${a.groupsWithDecoys} groups overlap, level ${b.level} needs ${rule.groupsWithDecoys}`);
  if (rule.pressure && a.traps === 0 && a.widest < 6 && a.genuine < 3) say('needs a false trail, a group of six candidates or three double words');
  const purple = b.groups.filter((g) => g.tier === 4).length;
  const blue = b.groups.filter((g) => g.tier === 3).length;
  if (purple + blue === 0) say('needs a tricky group');
  if (b.level === 5 && purple === 0 && blue < 2) say('Krazy needs a purple group or two blue ones');
  return out;
}

/** Words that appear on more than one board, with the boards: repetition across the set. */
export function repeatedWords(boards: readonly Board[]): Map<string, string[]> {
  const seen = new Map<string, string[]>();
  for (const b of boards) for (const w of b.groups.flatMap((g) => g.words)) seen.set(w, [...(seen.get(w) ?? []), b.id]);
  return new Map([...seen].filter(([, ids]) => ids.length > 1));
}
