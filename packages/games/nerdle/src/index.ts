import { compareBy, markGuess, type Difficulty, type GameModule, type Mark, type Rng } from '@krazy/game-sdk';

/*
 * Nerdle: guess the hidden equation, eight symbols long, in six tries. Every guess must itself
 * be a true equation. Marks work like Wordle.
 */

export const LENGTH = 8;
export const SYMBOLS = '0123456789+-*/=';

export interface NerdlePuzzle {
  readonly answer: string;
  readonly maxGuesses: number;
  readonly difficulty: Difficulty;
}

export interface NerdleState {
  readonly guesses: readonly string[];
  readonly marks: readonly (readonly Mark[])[];
  readonly current: string;
  readonly revealed: readonly number[];
  readonly error: 'short' | 'invalid' | null;
  readonly errorSeq: number;
  readonly moves: number;
  readonly hintsUsed: number;
}

export type NerdleMove =
  | { readonly kind: 'type'; readonly symbol: string }
  | { readonly kind: 'back' }
  | { readonly kind: 'submit' }
  | { readonly kind: 'reveal' };

/** Evaluates "12+3*4" with precedence; null if any division is not exact. */
function evaluate(expr: string): number | null {
  const tokens = expr.match(/\d+|[+\-*/]/g);
  if (!tokens || tokens.join('') !== expr) return null;
  // multiplication and division first
  const terms: (number | string)[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    if (t === '*' || t === '/') {
      const a = terms.pop() as number;
      const b = Number(tokens[++i]);
      if (t === '/' && (b === 0 || a % b !== 0)) return null;
      terms.push(t === '*' ? a * b : a / b);
    } else terms.push(/\d/.test(t) ? Number(t) : t);
  }
  let total = terms[0] as number;
  for (let i = 1; i < terms.length; i += 2) total = terms[i] === '+' ? total + (terms[i + 1] as number) : total - (terms[i + 1] as number);
  return total;
}

/** A true equation: one "=", a number on the right, no leading zeros, no empty operands. */
export function isValidEquation(eq: string): boolean {
  if (eq.length !== LENGTH || [...eq].some((c) => !SYMBOLS.includes(c))) return false;
  const parts = eq.split('=');
  if (parts.length !== 2) return false;
  const [lhs, rhs] = parts as [string, string];
  if (!/^\d+$/.test(rhs) || !/^\d+([+\-*/]\d+)+$/.test(lhs)) return false;
  const numbers = [...lhs.split(/[+\-*/]/), rhs];
  if (numbers.some((n) => n.length > 1 && n.startsWith('0'))) return false;
  const value = evaluate(lhs);
  return value !== null && value >= 0 && value === Number(rhs);
}

const OPS: Record<Difficulty, string> = { 1: '+-', 2: '+-', 3: '+-*', 4: '+-*/', 5: '+-*/' };

function generate(rng: Rng, difficulty: Difficulty): NerdlePuzzle {
  const ops = OPS[difficulty];
  const twoOps = difficulty >= 4;
  for (let tries = 0; tries < 20_000; tries++) {
    const n = () => String(rng.int(1, rng.next() < 0.5 ? 9 : 99));
    const lhs = twoOps ? `${n()}${rng.pick([...ops])}${n()}${rng.pick([...ops])}${n()}` : `${n()}${rng.pick([...ops])}${n()}`;
    const value = evaluate(lhs);
    if (value === null || value < 0 || !Number.isInteger(value)) continue;
    const eq = `${lhs}=${value}`;
    if (isValidEquation(eq)) return { answer: eq, maxGuesses: 6, difficulty };
  }
  return { answer: '12+35=47', maxGuesses: 6, difficulty };
}

const solved = (p: NerdlePuzzle, s: NerdleState) => s.guesses.at(-1) === p.answer;
const over = (p: NerdlePuzzle, s: NerdleState) => solved(p, s) || s.guesses.length >= p.maxGuesses;

function applyMove(p: NerdlePuzzle, s: NerdleState, move: NerdleMove): NerdleState {
  if (over(p, s)) return s;
  switch (move.kind) {
    case 'type':
      if (s.current.length >= LENGTH || !SYMBOLS.includes(move.symbol) || move.symbol.length !== 1) return s;
      return { ...s, current: s.current + move.symbol, error: null };
    case 'back':
      return s.current ? { ...s, current: s.current.slice(0, -1), error: null } : s;
    case 'submit':
      if (s.current.length < LENGTH) return { ...s, error: 'short', errorSeq: s.errorSeq + 1 };
      if (!isValidEquation(s.current)) return { ...s, error: 'invalid', errorSeq: s.errorSeq + 1 };
      return {
        ...s,
        guesses: [...s.guesses, s.current],
        marks: [...s.marks, markGuess(s.current, p.answer)],
        current: '',
        error: null,
        moves: s.moves + 1,
      };
    case 'reveal': {
      const known = new Set(s.revealed);
      s.marks.forEach((row) => row.forEach((m, i) => m === 'correct' && known.add(i)));
      const next = [...Array(LENGTH).keys()].find((i) => !known.has(i));
      return next === undefined ? s : { ...s, revealed: [...s.revealed, next], hintsUsed: s.hintsUsed + 1 };
    }
  }
}

export const nerdle: GameModule<NerdlePuzzle, NerdleState, NerdleMove> = {
  meta: {
    id: 'nerdle',
    name: 'נרדל',
    tagline: 'לנחש משוואה בת שמונה תווים',
    howTo: [
      'מנחשים משוואה בת שמונה תווים, למשל 12+35=47.',
      'כל ניחוש חייב להיות משוואה נכונה.',
      'חום: התו במקום הנכון. ורוד: קיים במקום אחר. בז׳ בהיר: לא קיים.',
      'כפל וחילוק לפני חיבור וחיסור. יש שש הזדמנויות.',
    ],
    category: 'numbers',
    minutes: 4,
  },
  competition: {
    rule: 'fewest-attempts',
    progress: (p, s) => (solved(p, s) ? 1 : Math.max(0, ...s.marks.map((r) => r.filter((m) => m === 'correct').length)) / LENGTH),
    result: (p, s, timeMs) => {
      const won = solved(p, s);
      return { solved: won, timeMs, moves: s.moves, mistakes: 0, hintsUsed: s.hintsUsed, attempts: (won ? s.guesses.length : p.maxGuesses + 1) + s.hintsUsed };
    },
    compare: compareBy['fewest-attempts'],
  },
  generate,
  createState: () => ({ guesses: [], marks: [], current: '', revealed: [], error: null, errorSeq: 0, moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved: solved,
  isOver: over,
  hint: (p, s) => (over(p, s) ? null : { kind: 'reveal' }),
  describeSolution: (p) => p.answer,
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as NerdlePuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as NerdleState,
};
