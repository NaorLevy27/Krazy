import { compareBy, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { ladderLexicon, LETTERS, normalize, THEMES } from '@krazy/lexicon';

/*
 * Word ladder (סולם מילים): get from one four-letter word to another, changing one letter at a
 * time, every step a real word. Ends are everyday nouns; any valid path counts.
 */

export interface LadderPuzzle {
  readonly start: string;
  readonly target: string;
  /** Length of the shortest path, in steps. */
  readonly par: number;
  readonly difficulty: Difficulty;
}

export type LadderError = 'not-word' | 'not-one' | 'repeat' | 'short';

export interface LadderState {
  readonly chain: readonly string[];
  readonly error: LadderError | null;
  readonly moves: number;
  readonly hintsUsed: number;
}

export type LadderMove = { readonly kind: 'word'; readonly word: string } | { readonly kind: 'hint' };

const STEPS: Record<Difficulty, number> = { 1: 4, 2: 5, 3: 6, 4: 7, 5: 8 };

let endsCache: string[] | null = null;
/** Ladder ends: four-letter words from the themed lists, so every puzzle starts and ends on something real. */
function ends(): string[] {
  if (endsCache) return endsCache;
  const lex = ladderLexicon();
  endsCache = [...new Set(THEMES.flatMap((t) => t.words).map(normalize))].filter((w) => w.length === 4 && lex.isWord(w));
  return endsCache;
}

export const oneApart = (a: string, b: string) => a.length === b.length && [...a].filter((ch, i) => ch !== b[i]).length === 1;

function neighbours(word: string, ok: (w: string) => boolean): string[] {
  const out: string[] = [];
  for (let i = 0; i < word.length; i++)
    for (const ch of LETTERS) {
      if (ch === word[i]) continue;
      const w = word.slice(0, i) + ch + word.slice(i + 1);
      if (ok(w)) out.push(w);
    }
  return out;
}

/** Shortest path from `from` to `to`, preferring common words and falling back to all. */
export function shortestPath(from: string, to: string): string[] | null {
  const lex = ladderLexicon();
  const common = new Set([...lex.common, ...ends()]);
  for (const ok of [(w: string) => common.has(w) || w === to, (w: string) => lex.isWord(w)]) {
    const prev = new Map<string, string>([[from, '']]);
    const queue = [from];
    while (queue.length) {
      const w = queue.shift()!;
      if (w === to) {
        const path = [w];
        for (let p = prev.get(w)!; p; p = prev.get(p)!) path.unshift(p);
        return path;
      }
      for (const n of neighbours(w, ok)) if (!prev.has(n)) prev.set(n, w), queue.push(n);
    }
  }
  return null;
}

function generate(rng: Rng, difficulty: Difficulty): LadderPuzzle {
  const lex = ladderLexicon();
  const endSet = new Set(ends());
  const common = new Set([...lex.common, ...endSet]);
  const want = STEPS[difficulty];
  for (let attempt = 0; ; attempt++) {
    const sub = rng.fork(`l${attempt}`);
    const start = sub.pick(ends());
    // Breadth-first over common words: every end at exactly `want` steps is a fair target.
    const dist = new Map<string, number>([[start, 0]]);
    let frontier = [start];
    for (let d = 1; d <= want && frontier.length; d++) {
      const next: string[] = [];
      for (const w of frontier) for (const n of neighbours(w, (x) => common.has(x))) if (!dist.has(n)) dist.set(n, d), next.push(n);
      frontier = next;
    }
    const targets = frontier.filter((w) => endSet.has(w));
    if (targets.length === 0) continue;
    const target = sub.pick(targets);
    // The true shortest path may run through rarer words; par is what a player can reach.
    const par = shortestPath(start, target)!.length - 1;
    if (par < want - 1) continue;
    return { start, target, par, difficulty };
  }
}

const last = (p: LadderPuzzle, s: LadderState) => s.chain[s.chain.length - 1] ?? p.start;

function applyMove(p: LadderPuzzle, s: LadderState, move: LadderMove): LadderState {
  if (last(p, s) === p.target) return s;
  if (move.kind === 'hint') {
    const path = shortestPath(last(p, s), p.target);
    if (!path || path.length < 2) return s;
    return { ...s, chain: [...s.chain, path[1]!], error: null, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  const word = normalize(move.word);
  if (word.length !== 4) return { ...s, error: 'short' };
  if (!oneApart(last(p, s), word)) return { ...s, error: 'not-one' };
  if (word === p.start || s.chain.includes(word)) return { ...s, error: 'repeat' };
  if (!ladderLexicon().isWord(word) && word !== p.target) return { ...s, error: 'not-word' };
  return { ...s, chain: [...s.chain, word], error: null, moves: s.moves + 1 };
}

const isSolved = (p: LadderPuzzle, s: LadderState) => last(p, s) === p.target;

export const wordLadder: GameModule<LadderPuzzle, LadderState, LadderMove> = {
  meta: {
    id: 'word-ladder',
    name: 'סולם מילים',
    tagline: 'אות אחת בכל פעם, עד המילה שלמטה',
    howTo: [
      'מתחילים במילה שלמעלה וצריך להגיע למילה שלמטה.',
      'בכל שלב משנים אות אחת בדיוק, בלי להזיז את השאר. כל שלב חייב להיות מילה.',
      'אותיות סופיות נחשבות כמו רגילות.',
      'כל דרך שמגיעה ליעד טובה. ״יעד״ אומר כמה צעדים צריך לפחות.',
    ],
    daily: true,
    category: 'words',
    minutes: 3,
    parMs: { 1: 60_000, 2: 100_000, 3: 150_000, 4: 210_000, 5: 280_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => {
      const left = shortestPath(last(p, s), p.target);
      return left ? Math.max(0, 1 - (left.length - 1) / Math.max(p.par, 1)) : 0;
    },
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: Math.max(0, s.chain.length - p.par), hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: () => ({ chain: [], error: null, moves: 0, hintsUsed: 0 }),
  applyMove,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => ladderNudge(p, s, lv),
  describeSolution: (p) => (shortestPath(p.start, p.target) ?? []).join(' ← '),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as LadderPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as LadderState,
};

/** Which letter to change next, not what to change it to. */
export function ladderNudge(p: LadderPuzzle, s: LadderState, level = 0): string | null {
  const from = last(p, s);
  const path = shortestPath(from, p.target);
  if (!path || path.length < 2) return 'מהמילה הזאת אין דרך קצרה אל היעד. אפשר לבטל צעד אחורה ולנסות כיוון אחר.';
  const next = path[1]!;
  const k = [...from].findIndex((ch, i) => ch !== next[i]);
  const place = ['הראשונה', 'השנייה', 'השלישית', 'הרביעית'][k] ?? `במקום ${k + 1}`;
  if (level === 0) return `בצעד הבא כדאי לשנות את האות ${place} (מימין). נשארו לפחות ${path.length - 1} צעדים.`;
  const right = [...next][k]!;
  const others = [...'אבגדהוזחטיכלמנסעפצקרשת'].filter((ch) => ch !== right && ch !== [...from][k]);
  const seed = [...next].reduce((n, ch) => n * 13 + ch.charCodeAt(0), 3) >>> 0;
  const opts = [...new Set([right, others[seed % others.length]!, others[(seed >> 3) % others.length]!])].sort((a, b) => ((a.charCodeAt(0) * 5 + seed) % 11) - ((b.charCodeAt(0) * 5 + seed) % 11));
  return `את האות ${place} (מימין) כדאי להחליף באחת מ: ${opts.join(', ')}.`;
}
