import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { GROUPS, type Group } from './bank';

/*
 * Connections (קשרים): sixteen words hide four groups of four. Boards never show a word that
 * also belongs to another group on the same board, so every board has exactly one answer.
 */

export interface ShownGroup {
  readonly name: string;
  readonly tier: Group['tier'];
  readonly words: readonly string[];
}

export interface ConnectionsPuzzle {
  readonly groups: readonly ShownGroup[];
  /** The sixteen words in their starting order. */
  readonly words: readonly string[];
  readonly difficulty: Difficulty;
}

export interface ConnectionsState {
  /** Indices into puzzle.groups, in the order found. */
  readonly solved: readonly number[];
  readonly guesses: readonly (readonly string[])[];
  readonly mistakes: number;
  readonly moves: number;
  readonly hintsUsed: number;
}

export type ConnectionsMove = { readonly kind: 'guess'; readonly words: readonly string[] } | { readonly kind: 'hint' };

export const MAX_MISTAKES = 4;

/** Which tiers a level draws, easiest first. */
const TIERS: Record<Difficulty, readonly Group['tier'][]> = {
  1: [1, 1, 1, 2],
  2: [1, 1, 2, 3],
  3: [1, 2, 3, 3],
  4: [1, 2, 3, 4],
  5: [2, 3, 4, 4],
};

function generate(rng: Rng, difficulty: Difficulty): ConnectionsPuzzle {
  for (let attempt = 0; ; attempt++) {
    const sub = rng.fork(`c${attempt}`);
    const chosen: Group[] = [];
    for (const tier of TIERS[difficulty]) {
      const options = GROUPS.filter((g) => g.tier === tier && !chosen.includes(g));
      chosen.push(sub.pick(options));
    }
    const groups: ShownGroup[] = [];
    let ok = true;
    for (const g of chosen) {
      // Only words that belong to no other chosen group.
      const clean = g.members.filter((w) => !chosen.some((o) => o !== g && o.members.includes(w)));
      if (clean.length < 4) {
        ok = false;
        break;
      }
      groups.push({ name: g.name, tier: g.tier, words: sub.shuffle(clean).slice(0, 4) });
    }
    if (!ok) continue;
    const words = groups.flatMap((g) => g.words);
    if (new Set(words).size !== 16) continue;
    groups.sort((a, b) => a.tier - b.tier);
    return { groups, words: sub.shuffle(words), difficulty };
  }
}

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((w) => b.includes(w));

/** How many of a guess's words share the closest group: 3 means "one away". */
export function closeness(p: ConnectionsPuzzle, words: readonly string[]): number {
  return Math.max(...p.groups.map((g) => words.filter((w) => g.words.includes(w)).length));
}

function applyMove(p: ConnectionsPuzzle, s: ConnectionsState, move: ConnectionsMove): ConnectionsState {
  if (s.mistakes >= MAX_MISTAKES) return s;
  if (move.kind === 'hint') {
    const next = p.groups.findIndex((_, i) => !s.solved.includes(i));
    if (next < 0) return s;
    return { ...s, solved: [...s.solved, next], moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  if (move.words.length !== 4 || s.guesses.some((g) => same(g, move.words))) return s;
  const index = p.groups.findIndex((g, i) => !s.solved.includes(i) && same(g.words, move.words));
  const guesses = [...s.guesses, move.words];
  if (index < 0) return { ...s, guesses, mistakes: s.mistakes + 1, moves: s.moves + 1 };
  return { ...s, guesses, solved: [...s.solved, index], moves: s.moves + 1 };
}

const isSolved = (p: ConnectionsPuzzle, s: ConnectionsState) => s.solved.length === p.groups.length;

export const connections: GameModule<ConnectionsPuzzle, ConnectionsState, ConnectionsMove> = {
  meta: {
    id: 'connections',
    name: 'קשרים',
    tagline: '16 מילים, 4 קבוצות סודיות',
    howTo: [
      'בלוח יש 16 מילים שמתחלקות לארבע קבוצות של ארבע.',
      'בוחרים ארבע מילים שיש ביניהן קשר ולוחצים ״שליחה״.',
      'הקבוצות מהקלה (צהוב) ועד הערמומית (סגול). יש מילים שנראות כאילו הן שייכות לשתי קבוצות. רק חלוקה אחת עובדת.',
      'מותר לטעות ארבע פעמים. ״כמעט!״ אומר שחסרה מילה אחת.',
    ],
    daily: true,
    category: 'words',
    minutes: 4,
    parMs: { 1: 90_000, 2: 140_000, 3: 200_000, 4: 260_000, 5: 320_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => s.solved.length / p.groups.length,
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: s.mistakes, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: () => ({ solved: [], guesses: [], mistakes: 0, moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  isOver: (p, s) => isSolved(p, s) || s.mistakes >= MAX_MISTAKES,
  hint: (p, s) => (isSolved(p, s) || s.mistakes >= MAX_MISTAKES ? null : { kind: 'hint' }),
  describeSolution: (p) => p.groups.map((g) => `${g.name}: ${g.words.join(', ')}`).join('\n'),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as ConnectionsPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as ConnectionsState,
};
