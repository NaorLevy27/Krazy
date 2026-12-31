import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { normalize } from '@krazy/lexicon';
import { buildArrowword, type Arrow, type ClueMode } from './arrow';
import type { Clue, Subject, Tier } from './editorial';

export * from './editorial';
import { BANK } from './bank';
import { EXTRA } from './extra';
import { cluesByAnswer, SUBJECTS } from './editorial';

export type { Arrow };

/*
 * Hebrew criss-cross crossword. Column 0 is drawn on the right, so an across word runs with
 * rising columns, in reading order. Letters are compared without final forms, so a word may
 * end with ם where another word crosses it with מ.
 */

export interface Entry {
  readonly number: number;
  readonly dir: 'across' | 'down';
  readonly cells: readonly number[];
  readonly answer: string;
  /** The full clue, shown in the bar. */
  readonly clue: string;
  /** A word or two, written in the grid square before the answer, as in a תשחץ. */
  readonly short: string;
  /** The square holding the short clue, with an arrow into the answer. */
  readonly clueCell: number;
  /** How the arrow runs from the clue square to the first letter. */
  readonly arrow: Arrow;
  /** Editorial tier and subject of the clue (not set for the English grid). */
  readonly tier?: Tier;
  readonly subject?: Subject;
  /** For an answer of two words, the letters in each ([3, 5] for "דון קישוט"), so the bar can show the gap. */
  readonly parts?: readonly number[];
  /** True when the clue's fact was checked against a named source. */
  readonly verified?: boolean;
}

export interface CrosswordPuzzle {
  readonly rows: number;
  readonly cols: number;
  /** The normalised letter of each cell, or '' for a block. */
  readonly solution: readonly string[];
  readonly entries: readonly Entry[];
  /** Squares holding clues: one or two entry indices each. */
  readonly clueCells: readonly {
    readonly cell: number;
    readonly entries: readonly number[];
  }[];
  readonly difficulty: Difficulty;
}

export interface CrosswordState {
  readonly letters: readonly string[];
  /** Wrong letters of a word that was written in full, cleared as they're retyped. */
  readonly wrong: readonly number[];
  /** Letters given by a hint: they can't be changed. */
  readonly revealed: readonly number[];
  /** Letters guessed right on a locked square: they can't be changed either. */
  readonly confirmed?: readonly number[];
  /** Entries written in full and correct: ticked, and their letters are locked. */
  readonly done?: readonly number[];
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type CrosswordMove =
  | { readonly kind: 'type'; readonly cell: number; readonly letter: string }
  /** A guess on a locked square: checked at once, and each wrong one counts. */
  | { readonly kind: 'guess'; readonly cell: number; readonly letter: string }
  | { readonly kind: 'clear'; readonly cell: number }
  | { readonly kind: 'reveal'; readonly cell?: number };

/**
 * A board dealt before the clues were rewritten takes the new ones: any clue that is no longer in
 * the list gives way to one that is, near it in rating and short enough for its square. The same
 * for everyone who opens that board, so two players in a match read the same.
 */
function todaysClues(p: CrosswordPuzzle): CrosswordPuzzle {
  const now = cluesByAnswer(), alone = new Set(p.clueCells.filter((c) => c.entries.length === 1).map((c) => c.cell));
  let changed = false;
  const entries = p.entries.map((e) => {
    const list = now.get(e.answer);
    if (!list?.length || list.some((c) => c.clue === e.clue)) return e;
    const room = alone.has(e.clueCell) ? 99 : 14, far = (c: Clue) => Math.max(0, c.clue.length - room) * 3 + Math.abs(c.tier - (e.tier ?? 2));
    const c = [...list].sort((a, b) => far(a) - far(b))[0]!;
    changed = true;
    return { ...e, clue: c.clue, short: c.clue, tier: c.tier, subject: c.subject };
  });
  return changed ? { ...p, entries } : p;
}

function generateWith(mode: ClueMode, rng: Rng, difficulty: Difficulty): CrosswordPuzzle {
  const { rows, cols, placed } = buildArrowword(rng, difficulty, mode);
  const at = (r: number, c: number) => r * cols + c;
  const solution = new Array<string>(rows * cols).fill('');
  const cellsOf = (p: (typeof placed)[number]) => [...p.word].map((_, k) => at(p.r + (p.dir === 'down' ? k : 0), p.c + (p.dir === 'across' ? k : 0)));
  for (const p of placed) cellsOf(p).forEach((cell, k) => (solution[cell] = p.word[k]!));
  // Clues in reading order of their squares.
  const order = placed.map((p) => ({ p, cell: at(p.clueAt[0], p.clueAt[1]) })).sort((a, b) => a.cell - b.cell || (a.p.dir === 'across' ? -1 : 1));
  const entries: Entry[] = order.map(({ p, cell }, i) => ({
    number: i + 1,
    dir: p.dir,
    cells: cellsOf(p),
    answer: p.word,
    clue: p.clue,
    short: p.short,
    clueCell: cell,
    arrow: p.arrow,
    ...(p.chosen ? { tier: p.chosen.tier, subject: p.chosen.subject } : {}),
    ...(p.chosen?.parts ? { parts: p.chosen.parts } : {}),
    ...(p.chosen?.status === 'verified' ? { verified: true } : {}),
  }));
  const byCell = new Map<number, number[]>();
  entries.forEach((e, i) => byCell.set(e.clueCell, [...(byCell.get(e.clueCell) ?? []), i]));
  // In a square with two clues, the upper one is the one whose arrow leaves higher up.
  const EXIT: Record<Arrow, number> = { nw: 0, w: 1, es: 2, ws: 3, sw: 4, s: 5 };
  for (const list of byCell.values()) list.sort((a, b) => EXIT[entries[a]!.arrow] - EXIT[entries[b]!.arrow]);
  const clueCells = [...byCell].map(([cell, list]) => ({
    cell,
    entries: list,
  }));
  return { rows, cols, solution, entries, clueCells, difficulty };
}

const isSolved = (p: CrosswordPuzzle, s: CrosswordState) => p.solution.every((ch, i) => ch === '' || s.letters[i] === ch);

/** Cells that can't be changed: hint letters, right guesses and every letter of a finished word. */
export function lockedCells(p: CrosswordPuzzle, s: CrosswordState): Set<number> {
  const locked = new Set([...s.revealed, ...(s.confirmed ?? [])]);
  for (const i of s.done ?? []) for (const c of p.entries[i]!.cells) locked.add(c);
  return locked;
}

/** Answers with a second accepted spelling of the same length. */
const ALSO: Readonly<Record<string, readonly string[]>> = { נייטרונ: ['ניוטרונ'] };
/** True when that letter there is how a word through the square is also spelled. */
export const alsoFits = (p: CrosswordPuzzle, cell: number, letter: string) => p.entries.some((e) => e.cells.includes(cell) && ALSO[e.answer]?.some((w) => w[e.cells.indexOf(cell)] === letter));
/** A word written in full in its other spelling is right, and the grid keeps the one its crossings need. */
function settle(p: CrosswordPuzzle, letters: string[], cell: number): void {
  for (const e of p.entries) if (e.cells.includes(cell) && ALSO[e.answer]?.includes(e.cells.map((c) => letters[c]).join(''))) e.cells.forEach((c, k) => (letters[c] = e.answer[k]!));
}

/**
 * Checks every word through a cell once it is written in full. A correct word is ticked and
 * locked; a wrong one is marked as a whole (never which of its letters are off, which would
 * give the answer away), and that counts as one mistake. Squares already confirmed by a
 * finished crossing word stay as they are.
 */
function checkWordsAt(p: CrosswordPuzzle, s: CrosswordState, cell: number, counts: boolean): CrosswordState {
  const done = new Set(s.done ?? []);
  const wrong = new Set(s.wrong);
  let mistakes = s.mistakes;
  const pending: (readonly number[])[] = [];
  p.entries.forEach((e, i) => {
    if (done.has(i) || !e.cells.includes(cell) || !e.cells.every((c) => s.letters[c])) return;
    if (e.cells.every((c) => s.letters[c] === p.solution[c])) {
      done.add(i);
      e.cells.forEach((c) => wrong.delete(c));
    } else {
      pending.push(e.cells);
    }
  });
  // One letter can finish two wrong words; it is still one mistake.
  if (counts && pending.length) mistakes++;
  const locked = lockedCells(p, { ...s, done: [...done] });
  for (const cells of pending) for (const c of cells) if (!locked.has(c)) wrong.add(c);
  return { ...s, done: [...done], wrong: [...wrong], mistakes };
}

/** Editing a square takes the mark off every word through it: they are being reworked. */
function unmarkWordsAt(p: CrosswordPuzzle, wrong: readonly number[], cell: number): number[] {
  const through = new Set(p.entries.filter((e) => e.cells.includes(cell)).flatMap((e) => e.cells));
  through.add(cell);
  return wrong.filter((c) => !through.has(c));
}

function applyMove(p: CrosswordPuzzle, s: CrosswordState, move: CrosswordMove): CrosswordState {
  const letters = s.letters.slice();
  const locked = lockedCells(p, s);
  switch (move.kind) {
    case 'type': {
      if (p.solution[move.cell] === '' || locked.has(move.cell)) return s;
      letters[move.cell] = normalize(move.letter);
      settle(p, letters, move.cell);
      const next = {
        ...s,
        letters,
        wrong: unmarkWordsAt(p, s.wrong, move.cell),
        moves: s.moves + 1,
      };
      // Swapping one letter of a full word is a correction, not another mistake.
      return checkWordsAt(p, next, move.cell, !s.letters[move.cell]);
    }
    case 'guess': {
      if (p.solution[move.cell] === '' || locked.has(move.cell)) return s;
      letters[move.cell] = normalize(move.letter);
      if (alsoFits(p, move.cell, letters[move.cell]!)) letters[move.cell] = p.solution[move.cell]!;
      const rest = s.wrong.filter((c) => c !== move.cell);
      if (letters[move.cell] !== p.solution[move.cell]) return { ...s, letters, wrong: [...rest, move.cell], moves: s.moves + 1, mistakes: s.mistakes + 1 };
      const next = { ...s, letters, wrong: rest, confirmed: [...(s.confirmed ?? []), move.cell], moves: s.moves + 1 };
      return checkWordsAt(p, next, move.cell, true);
    }
    case 'clear': {
      if (locked.has(move.cell) || !letters[move.cell]) return s;
      letters[move.cell] = '';
      return {
        ...s,
        letters,
        wrong: unmarkWordsAt(p, s.wrong, move.cell),
        moves: s.moves + 1,
      };
    }
    case 'reveal': {
      const ok = (i: number) => p.solution[i] !== '' && !locked.has(i) && letters[i] !== p.solution[i];
      const cell = move.cell !== undefined && ok(move.cell) ? move.cell : p.solution.findIndex((_, i) => ok(i));
      if (cell < 0) return s;
      letters[cell] = p.solution[cell]!;
      const next = {
        ...s,
        letters,
        wrong: s.wrong.filter((c) => c !== cell),
        revealed: [...s.revealed, cell],
        moves: s.moves + 1,
        hintsUsed: s.hintsUsed + 1,
      };
      // A hint can finish a word too; a wrong word found this way isn't counted against you.
      return checkWordsAt(p, next, cell, false);
    }
    default:
      return s;
  }
}

function makeCrossword(mode: ClueMode, meta: GameModule<CrosswordPuzzle, CrosswordState, CrosswordMove>['meta']): GameModule<CrosswordPuzzle, CrosswordState, CrosswordMove> {
  return {
    meta,
    competition: {
      rule: 'first-to-solve',
      progress: (p, s) => {
        const total = p.solution.filter(Boolean).length;
        return p.solution.filter((ch, i) => ch && s.letters[i] === ch).length / total;
      },
      result: (p, s, timeMs) => ({
        solved: isSolved(p, s),
        timeMs,
        moves: s.moves,
        mistakes: s.mistakes,
        hintsUsed: s.hintsUsed,
      }),
      compare: compareBy['first-to-solve'],
    },
    generate: (rng, d) => generateWith(mode, rng, d),
    createState: (p) => ({
      letters: p.solution.map(() => ''),
      wrong: [],
      revealed: [],
      done: [],
      moves: 0,
      mistakes: 0,
      hintsUsed: 0,
    }),
    applyMove,
    isSolved,
    hint: (p, s) => (isSolved(p, s) ? null : { kind: 'reveal' }),
    nudge: (p, s, lv) => crosswordNudge(p, s, lv),
    serializePuzzle: (p) => JSON.stringify(p),
    deserializePuzzle: (raw) => (mode === 'mixed' ? todaysClues(JSON.parse(raw) as CrosswordPuzzle) : (JSON.parse(raw) as CrosswordPuzzle)),
    serializeState: (s) => JSON.stringify(s),
    deserializeState: (raw) => JSON.parse(raw) as CrosswordState,
  };
}

export const crossword = makeCrossword('mixed', {
  id: 'crossword',
  name: 'תשחץ',
  tagline: 'הגדרות בתוך המשבצות, חצים לתשובות',
  howTo: [
      'כמו בתשחץ של העיתון: ההגדרה כתובה במשבצת, והחץ מראה לאן התשובה הולכת.',
      'נוגעים בהגדרה או במשבצת. ההגדרה המלאה מופיעה למעלה, ונגיעה נוספת מחליפה בין מאוזן למאונך.',
      'מקלידים במקלדת. אות סופית ורגילה נחשבות אותו דבר.',
      'כשמילה כתובה במלואה היא נבדקת: נכונה מקבלת ✓ וננעלת, ושגויה מסומנת כולה באדום ונחשבת טעות אחת.',
    ],
  daily: true,
  category: 'words',
  minutes: 9,
  parMs: { 1: 450_000, 2: 520_000, 3: 600_000, 4: 750_000, 5: 900_000 },
});

export const englishCrossword = makeCrossword('english', {
  id: 'english-crossword',
  name: 'תשחץ באנגלית',
  tagline: 'הגדרה באנגלית, תשובה בעברית',
  howTo: [
      'תשחץ שבו כל הגדרה היא מילה באנגלית, והתשובה היא התרגום שלה לעברית.',
      'למשל Moon זה ירח, ו־Book זה ספר.',
      'ההגדרה מופיעה גם למעלה. נגיעה נוספת במשבצת מחליפה כיוון.',
      'מילה שכתבת במלואה נבדקת: נכונה מקבלת ✓ וננעלת. ',
    ],
  category: 'words',
  minutes: 8,
  parMs: { 1: 400_000, 2: 480_000, 3: 540_000, 4: 620_000, 5: 750_000 },
});

export { BANK };

/**
 * The final editorial check on a built grid. Returns every problem found; a puzzle that reaches
 * a player has none.
 */
export function puzzleProblems(p: CrosswordPuzzle): string[] {
  const out: string[] = [];
  const answers = new Set<string>();
  const clueSquares = new Set(p.clueCells.map((c) => c.cell));
  for (const e of p.entries) {
    if (!e.clue.trim() || !e.short.trim()) out.push(`entry ${e.number} has no clue`);
    if (e.cells.length !== e.answer.length) out.push(`${e.answer}: length does not match its cells`);
    const read = e.cells.map((c) => p.solution[c]).join('');
    if (read !== e.answer) out.push(`${e.answer}: grid reads ${read}`);
    if (answers.has(e.answer)) out.push(`${e.answer}: appears twice`);
    answers.add(e.answer);
    if (e.cells.some((c) => clueSquares.has(c))) out.push(`${e.answer}: runs through a clue square`);
    if (p.solution[e.clueCell]) out.push(`${e.answer}: clue square holds a letter`);
    if (e.answer !== normalize(e.answer)) out.push(`${e.answer}: not normalised`);
  }
  // As in print, every square is a letter or a clue: nothing is left blank.
  const blanks = p.solution.filter((ch, i) => !ch && !clueSquares.has(i)).length;
  if (blanks) out.push(`${blanks} blank squares`);
  // Every clue square carries one or two clues.
  for (const c of p.clueCells) if (c.entries.length < 1 || c.entries.length > 2) out.push(`clue square ${c.cell} holds ${c.entries.length} clues`);
  // Every letter square belongs to at least one answer.
  const covered = new Set(p.entries.flatMap((e) => e.cells));
  p.solution.forEach((ch, i) => ch && !covered.has(i) && out.push(`orphan letter at ${i}`));
  return out;
}

/**
 * A pointer, never a letter: wrong letters first (which word to look at again), else the
 * word closest to done, with the field its clue comes from.
 */
export function crosswordNudge(p: CrosswordPuzzle, s: CrosswordState, level = 0): string | null {
  const done = new Set(s.done ?? []);
  const wrongIn = p.entries.findIndex((e, i) => !done.has(i) && e.cells.every((c) => s.letters[c]) && e.cells.some((c) => s.letters[c] !== p.solution[c]));
  if (wrongIn >= 0) return `המילה של ״${p.entries[wrongIn]!.short}״ לא מתאימה. אולי מילה אחרת עם אותו מספר אותיות?`;
  const open = p.entries.map((e, i) => ({ e, i, have: e.cells.filter((c) => s.letters[c]).length })).filter((x) => !done.has(x.i) && x.have < x.e.cells.length);
  if (!open.length) return null;
  const best = open.sort((a, b) => b.have / b.e.cells.length - a.have / a.e.cells.length || a.e.cells.length - b.e.cells.length)[0]!;
  if (level > 0) return wordNudge(p, s, best.i, level);
  const field = best.e.subject ? ` (מתחום ${SUBJECTS[best.e.subject]})` : '';
  if (best.have > 0) return `כדאי לנסות את ״${best.e.short}״${field}: כבר יש בה ${best.have} מתוך ${best.e.cells.length} אותיות, והן יעזרו לנחש.`;
  return `כדאי להתחיל מ״${best.e.short}״${field}, מילה של ${best.e.cells.length} אותיות. מילים קצרות פותחות את הלוח.`;
}

const HEB = 'אבגדהוזחטיכלמנסעפצקרשת';

/**
 * A nudge about one word, saying more each time but never the word: first its field and
 * length, then three letters of which exactly one is in it, then the letter it starts with
 * (when that square is still empty).
 */
export function wordNudge(p: CrosswordPuzzle, s: CrosswordState, index: number, level: number): string | null {
  const e = p.entries[index];
  if (!e) return null;
  const answer = e.cells.map((c) => p.solution[c]!);
  const filled = e.cells.map((c) => s.letters[c] || '');
  // Only a full word is judged, and only as a whole: no counting letters that are off.
  if (filled.every(Boolean) && filled.some((ch, i) => ch !== answer[i])) return `המילה ב״${e.short}״ לא מתאימה. אולי מילה נרדפת באותו אורך?`;
  if (filled.every(Boolean)) return 'המילה הזאת כבר נכונה! אפשר לעבור להגדרה אחרת.';
  if (level === 0) {
    const field = e.subject ? `מתחום ${SUBJECTS[e.subject]}, ` : '';
    return `״${e.short}״: ${field}מילה של ${answer.length} אותיות${filled.some(Boolean) ? `, ויש לך כבר ${filled.filter(Boolean).length}` : ''}.`;
  }
  const seed = [...e.short].reduce((n, ch) => n * 31 + ch.charCodeAt(0), index) >>> 0;
  if (level === 1) {
    const missing = answer.filter((ch, i) => !filled[i]);
    const pick = missing[seed % missing.length]!;
    const decoys = [...HEB].filter((ch) => !answer.includes(ch));
    const three = [pick, decoys[seed % decoys.length]!, decoys[(seed + 1 + ((seed >>> 4) % (decoys.length - 1))) % decoys.length]!];
    const uniq = [...new Set(three)].sort((a, b) => ((a.charCodeAt(0) * 7 + seed) % 13) - ((b.charCodeAt(0) * 7 + seed) % 13));
    return `באחת המשבצות הריקות של ״${e.short}״ יש אחת מהאותיות: ${uniq.join(', ')}.`;
  }
  const first = filled.findIndex((ch) => !ch);
  const place = first === 0 ? 'מתחילה' : `באות ה־${first + 1} שלה יש`;
  return `״${e.short}״ ${place} ${first === 0 ? 'באות' : ''} ${answer[first]}. מכאן כבר אפשר!`.replace(/\s+/g, ' ');
}
