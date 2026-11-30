import { compareBy, createRng, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { GROUPS, type Group } from './bank';
import { BOARDS } from './boards';
import type { Board, BoardLevel } from './boards/types';
import { countSolutions } from './quality';

export * from './quality';
export { BOARDS } from './boards';
export type { Board, BoardGroup, BoardLevel, Trap } from './boards/types';

/*
 * Connections (קשרים): sixteen words hide four groups of four.
 * The harder levels (מאתגר, קשה, Krazy) deal hand-built boards, designed as a whole with words
 * that seem to belong to two groups and false trails; each one passed the quality gate in
 * quality.ts. The two easy levels assemble boards from the group bank, with a little overlap
 * that elimination resolves. Either way every board has exactly one answer.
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
  /** The hand-built board it came from, if any. */
  readonly board?: string;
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

/** Which tiers an assembled level draws, easiest first. */
const TIERS: Record<1 | 2, readonly Group['tier'][]> = {
  1: [1, 2, 2, 3],
  2: [1, 2, 3, 4],
};

/** Words that fit two of the shown groups, which elimination has to settle. */
const OVERLAP: Record<1 | 2, number> = { 1: 1, 2: 2 };

/** Groups too childish for a grown-up board, even an easy one. */
const KIDS = new Set([
  'צבעים', 'פירות', 'ירקות', 'בגדים', 'רהיטים', 'כלי תחבורה', 'איברים בגוף', 'חיות בית', 'כיוונים', 'עונות השנה',
  'בני משפחה', 'ימות השבוע', 'צורות', 'רגשות', 'כלי כתיבה', 'חדרים בבית', 'חודשים לועזיים', 'חיות בספארי',
]);

let dealSeed = '';
/** The seed being dealt: daily and stage boards follow a fixed rotation, so none repeats. */
export function setDealSeed(seed: string): void {
  dealSeed = seed;
}

/** A level's boards in a fixed shuffled order; daily boards walk through it day by day. */
const ROTATION = new Map<BoardLevel, readonly Board[]>();
function rotation(level: BoardLevel): readonly Board[] {
  let order = ROTATION.get(level);
  if (!order) {
    order = createRng(`connections:rotation:${level}`).shuffle(BOARDS.filter((b) => b.level === level));
    ROTATION.set(level, order);
  }
  return order;
}

function pickBoard(rng: Rng, level: BoardLevel): Board | null {
  const order = rotation(level);
  if (!order.length) return null;
  const daily = /^daily:(\d{4})-(\d{2})-(\d{2}):/.exec(dealSeed);
  if (daily) {
    const day = Math.round(Date.UTC(+daily[1]!, +daily[2]! - 1, +daily[3]!) / 86_400_000);
    return order[day % order.length]!;
  }
  const stage = /^stage:[^:]+:(\d+)$/.exec(dealSeed);
  // Stages start half way round the rotation, away from the dailies of the coming weeks.
  if (stage) return order[(Number(stage[1]) + Math.floor(order.length / 2)) % order.length]!;
  return order[rng.int(0, order.length - 1)]!;
}

function fromBoard(rng: Rng, b: Board, difficulty: Difficulty): ConnectionsPuzzle {
  const groups: ShownGroup[] = [...b.groups].sort((x, y) => x.tier - y.tier).map((g) => ({ name: g.name, tier: g.tier, words: g.words }));
  return { groups, words: rng.shuffle(groups.flatMap((g) => g.words)), difficulty, board: b.id };
}

/** Easy levels: four bank groups, sharing a word or two that only one split can place. */
function assemble(rng: Rng, level: 1 | 2): ConnectionsPuzzle {
  let best: { p: ConnectionsPuzzle; score: number } | null = null;
  for (let attempt = 0; attempt < 400 && !(best && best.score >= OVERLAP[level]); attempt++) {
    const sub = rng.fork(`c${attempt}`);
    const chosen: Group[] = [];
    for (const tier of TIERS[level]) {
      const options = GROUPS.filter((g) => g.tier === tier && !KIDS.has(g.name) && !chosen.includes(g));
      chosen.push(sub.pick(options));
    }
    // Each group takes four of its members; a word may be listed by another chosen group too.
    const taken = new Set<string>();
    const groups: ShownGroup[] = [];
    for (const g of chosen) {
      const four = sub.shuffle(g.members.filter((w) => !taken.has(w))).slice(0, 4);
      if (four.length < 4) break;
      four.forEach((w) => taken.add(w));
      groups.push({ name: g.name, tier: g.tier, words: four });
    }
    if (groups.length < 4) continue;
    const words = groups.flatMap((g) => g.words);
    // A solver may put a word in any shown group that lists it: only one split may work.
    const sets = chosen.map((g) => g.members.filter((w) => words.includes(w)));
    if (countSolutions(words, sets) !== 1) continue;
    const overlap = words.filter((w) => chosen.filter((g) => g.members.includes(w)).length > 1).length;
    if (!best || overlap > best.score) {
      groups.sort((a, b) => a.tier - b.tier);
      best = { p: { groups, words: sub.shuffle(words), difficulty: level }, score: overlap };
    }
  }
  return best!.p;
}

function generate(rng: Rng, difficulty: Difficulty): ConnectionsPuzzle {
  if (difficulty >= 3) {
    const b = pickBoard(rng, difficulty as BoardLevel);
    if (b) return fromBoard(rng, b, difficulty);
  }
  return assemble(rng, difficulty >= 2 ? 2 : 1);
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
      'הקבוצות מהקלה (צהוב) ועד הערמומית (סגול). יש מילים שנראות כאילו הן שייכות לשתי קבוצות, ויש קשרים מפתים שאינם קבוצה בכלל. רק חלוקה אחת עובדת.',
      'ברמות הגבוהות הקשר הוא לפעמים משחק מילים: מילה חבויה, צירוף, או משמעות כפולה.',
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
  nudge: (p, s, lv) => connectionsNudge(p, s, lv),
  describeSolution: (p) => p.groups.map((g) => `${g.name}: ${g.words.join(', ')}`).join('\n'),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as ConnectionsPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as ConnectionsState,
};

/** Names one group's theme (the easiest left), never its words. */
export function connectionsNudge(p: ConnectionsPuzzle, s: ConnectionsState, level = 0): string | null {
  const left = p.groups.map((g, i) => ({ g, i })).filter((x) => !s.solved.includes(x.i));
  if (!left.length) return null;
  const { g } = left.sort((a, b) => a.g.tier - b.g.tier)[0]!;
  if (level === 0) return `אחת הקבוצות: ״${g.name}״. אילו ארבע מילים מתאימות לה?`;
  if (level === 1) return `״${g.words[0]}״ שייכת לקבוצה ״${g.name}״. מי עוד?`;
  return `״${g.words[0]}״ ו״${g.words[1]}״ באותה קבוצה (״${g.name}״). חסרות עוד שתיים.`;
}
