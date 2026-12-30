import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';

/*
 * Pairs (זוגות): cards lie face down; turn two at a time and keep the ones that match.
 * A miss counts as a mistake only when one of the two cards had already been seen.
 */

export interface PairsPuzzle {
  readonly rows: number;
  readonly cols: number;
  /** Symbol per card; each appears exactly twice. */
  readonly cards: readonly string[];
  readonly difficulty: Difficulty;
}

export interface PairsState {
  readonly matched: readonly number[];
  /** Face-up cards not yet matched: one, or two that missed and are about to turn back. */
  readonly open: readonly number[];
  readonly seen: readonly number[];
  readonly moves: number;
  readonly mistakes: number;
  readonly hintsUsed: number;
}

export type PairsMove = { readonly kind: 'flip'; readonly cell: number } | { readonly kind: 'hint' };

const SHAPE: Record<Difficulty, readonly [number, number]> = { 1: [4, 4], 2: [5, 4], 3: [6, 4], 4: [6, 5], 5: [7, 6] };
/** The most cards in a short cut. */
export const SHORT_CARDS = 20;
const SYMBOLS = [
  '🌸', '🌙', '⭐', '🍓', '🍋', '🍉', '🥑', '🍒', '🌵', '🍄', '🐚', '🦋', '🐢', '🦊', '🐼', '🐙', '🎈', '🎧', '📷', '🎨',
  '☕', '🍩', '🧁', '🍕', '🌈', '🔥', '❄️', '⚓', '🚲', '✈️', '🎁', '💎', '🔑', '🕯️', '🧩', '🎲', '🌻', '🐝', '🦄', '🍀',
];

function generate(rng: Rng, difficulty: Difficulty): PairsPuzzle {
  const [rows, cols] = SHAPE[difficulty];
  const pairs = (rows * cols) / 2;
  const chosen = rng.shuffle(SYMBOLS).slice(0, pairs);
  return { rows, cols, cards: rng.shuffle([...chosen, ...chosen]), difficulty };
}

function applyMove(p: PairsPuzzle, s: PairsState, move: PairsMove): PairsState {
  if (move.kind === 'hint') {
    // Turn up a matching pair outright.
    const cell = p.cards.findIndex((_, i) => !s.matched.includes(i));
    if (cell < 0) return s;
    const twin = p.cards.findIndex((c, i) => i !== cell && c === p.cards[cell]);
    return { ...s, matched: [...s.matched, cell, twin], open: [], moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  const { cell } = move;
  // After a miss both cards are still up; any tap turns them back and starts a new pair.
  if (s.matched.includes(cell) || (s.open.length < 2 && s.open.includes(cell))) return s;
  const open = s.open.length >= 2 ? [cell] : [...s.open, cell];
  const seen = s.seen.includes(cell) ? s.seen : [...s.seen, cell];
  if (open.length < 2) return { ...s, open, seen, moves: s.moves + 1 };
  const [a, b] = open as [number, number];
  if (p.cards[a] === p.cards[b]) return { ...s, open: [], matched: [...s.matched, a, b], seen, moves: s.moves + 1 };
  // A miss counts when the first card's twin had already been seen: you could have found it.
  const known = s.seen.some((i) => i !== a && i !== b && p.cards[i] === p.cards[a]);
  return { ...s, open, seen, moves: s.moves + 1, mistakes: s.mistakes + (known ? 1 : 0) };
}

const isSolved = (p: PairsPuzzle, s: PairsState) => s.matched.length === p.cards.length;

export const pairs: GameModule<PairsPuzzle, PairsState, PairsMove> = {
  meta: {
    id: 'pairs',
    name: 'זוגות',
    tagline: 'לזכור איפה הסתתר כל קלף',
    howTo: [
      'כל הקלפים הפוכים. הופכים שניים בכל תור.',
      'אם הם זהים, הם נשארים פתוחים. אם לא, הם נסגרים בתור הבא.',
      'אם כבר ראית את בן הזוג של הקלף הראשון ובכל זאת פספסת, זו טעות. כדאי לזכור!',
    ],
    category: 'memory',
    minutes: 3,
    parMs: { 1: 45_000, 2: 70_000, 3: 100_000, 4: 140_000, 5: 210_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => s.matched.length / p.cards.length,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: () => ({ matched: [], open: [], seen: [], moves: 0, mistakes: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  short: (p) => (p.cards.length <= SHORT_CARDS ? p : null),
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => pairsNudge(p, s, lv),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as PairsPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as PairsState,
};

/** A pair she has already seen both halves of: first that it exists, then where. */
export function pairsNudge(p: PairsPuzzle, s: PairsState, level = 0): string | null {
  const matched = new Set(s.matched);
  const seen = new Set(s.seen);
  const pairs = new Map<string, number[]>();
  p.cards.forEach((sym, i) => !matched.has(i) && pairs.set(sym, [...(pairs.get(sym) ?? []), i]));
  const known = [...pairs.values()].find((cells) => cells.length === 2 && cells.every((c) => seen.has(c)));
  const row = (c: number) => Math.floor(c / p.cols) + 1;
  if (!known) {
    const half = [...pairs.values()].find((cells) => cells.some((c) => seen.has(c)));
    if (level === 0) return 'עוד לא נפתחו שני החצאים של אף זוג. כדאי להפוך קלף חדש קודם.';
    if (!half) return level === 1 ? 'כדאי לעבור שורה אחרי שורה, ולתת שם לכל ציור שנפתח.' : `יש כאן ${pairs.size} זוגות. אפשר לזכור אותם בקבוצות של שלושה.`;
    const at = half.find((c) => seen.has(c))!;
    const twin = half.find((c) => c !== at)!;
    return level === 1 ? `קלף אחד מזוג כבר נפתח בשורה ${row(at)}. בן הזוג שלו עוד מוסתר.` : `בן הזוג של ${p.cards[at]} מסתתר בשורה ${row(twin)}.`;
  }
  if (level === 0) return 'את שני הקלפים של זוג אחד כבר ראית! איפה הם היו?';
  const [a, b] = known as [number, number];
  return level === 1 ? `אחד מהם בשורה ${row(a)}.` : `אחד בשורה ${row(a)}, והשני בשורה ${row(b)}.`;
}
