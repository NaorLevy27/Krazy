import { compareBy, dealOne, type Difficulty, type GameModule, type Rng } from '@krazy/game-sdk';
import { displayWord, ladderLexicon, LETTERS, normalize } from '@krazy/lexicon';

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

export type LadderError = 'not-word' | 'rare' | 'not-one' | 'repeat' | 'short';

export interface LadderState {
  readonly chain: readonly string[];
  readonly error: LadderError | null;
  /** Counts refused words, so the same slip twice still shows its message. */
  readonly errorSeq?: number;
  /** The rare word waiting for a second press. */
  readonly asked?: string;
  readonly moves: number;
  readonly hintsUsed: number;
}

export type LadderMove = { readonly kind: 'word'; readonly word: string } | { readonly kind: 'hint' };

const STEPS: Record<Difficulty, number> = { 1: 3, 2: 4, 3: 5, 4: 6, 5: 7 };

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

let commonCache: Set<string> | null = null;
const commonSet = () => (commonCache ??= new Set(ladderLexicon().common));

/** Shortest path from `from` to `to`, preferring common words and falling back to all; never through `skip`. */
export function shortestPath(from: string, to: string, skip: readonly string[] = []): string[] | null {
  const lex = ladderLexicon();
  const common = commonSet();
  const used = new Set(skip);
  for (const list of [(w: string) => common.has(w) || w === to, (w: string) => lex.isWord(w)]) {
    const ok = (w: string) => !used.has(w) && list(w);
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

/** Every pair of ends that sits exactly `steps` apart through everyday words. */
const pairsCache = new Map<number, [string, string][]>();
function pairsAt(steps: number): [string, string][] {
  if (!pairsCache.size) {
    const common = commonSet();
    const ends = ladderLexicon().ends;
    const endSet = new Set(ends);
    const next = new Map([...common].map((w) => [w, neighbours(w, (x) => common.has(x))]));
    for (const start of ends) {
      const dist = new Map<string, number>([[start, 0]]);
      let frontier = [start];
      for (let d = 1; d <= 8 && frontier.length; d++) {
        const out: string[] = [];
        for (const w of frontier) for (const n of next.get(w) ?? []) if (!dist.has(n)) dist.set(n, d), out.push(n);
        for (const w of out) if (endSet.has(w)) pairsCache.set(d, [...(pairsCache.get(d) ?? []), [start, w]]);
        frontier = out;
      }
    }
  }
  return pairsCache.get(steps) ?? [];
}

/** First words, each dealt once before any comes back; then a partner at the level's distance. */
function generate(rng: Rng, difficulty: Difficulty): LadderPuzzle {
  let steps = STEPS[difficulty];
  while (steps > 2 && pairsAt(steps).length < 60) steps--;
  const pairs = pairsAt(steps);
  const start = dealOne('word-ladder', [...new Set(pairs.map(([a]) => a))].sort(), difficulty, rng);
  const [, target] = rng.pick(pairs.filter(([a]) => a === start));
  return { start, target, par: steps, difficulty };
}

const last = (p: LadderPuzzle, s: LadderState) => s.chain[s.chain.length - 1] ?? p.start;

/** The words already on the ladder, except the one being stood on. */
const behind = (p: LadderPuzzle, s: LadderState) => [p.start, ...s.chain].filter((w) => w !== last(p, s));

function applyMove(p: LadderPuzzle, s: LadderState, move: LadderMove): LadderState {
  if (last(p, s) === p.target) return s;
  if (move.kind === 'hint') {
    const path = shortestPath(last(p, s), p.target, behind(p, s));
    if (!path || path.length < 2) return s;
    return { ...s, chain: [...s.chain, path[1]!], error: null, asked: undefined, moves: s.moves + 1, hintsUsed: s.hintsUsed + 1 };
  }
  const word = normalize(move.word);
  const refuse = (error: LadderError, asked?: string): LadderState => ({ ...s, error, asked, errorSeq: (s.errorSeq ?? 0) + 1 });
  if (word.length !== 4) return refuse('short');
  if (!oneApart(last(p, s), word)) return refuse('not-one');
  if (word === p.start || s.chain.includes(word)) return refuse('repeat');
  const lex = ladderLexicon();
  if (word !== p.target && !lex.isWord(word) && s.asked !== word) return lex.isRare(word) ? refuse('rare', word) : refuse('not-word');
  return { ...s, chain: [...s.chain, word], error: null, asked: undefined, moves: s.moves + 1 };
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
      'כל דרך טובה, גם ארוכה. המספר למעלה הוא דרך אחת במילים יומיומיות, ולפעמים אפשר גם בפחות.',
    ],
    daily: true,
    category: 'words',
    minutes: 3,
    parMs: { 1: 60_000, 2: 100_000, 3: 150_000, 4: 210_000, 5: 280_000 },
  },
  competition: {
    rule: 'first-to-solve',
    progress: (p, s) => {
      const left = shortestPath(last(p, s), p.target, behind(p, s));
      return left ? Math.max(0, 1 - (left.length - 1) / Math.max(p.par, 1)) : 0;
    },
    result: (p, s, timeMs) => ({ solved: isSolved(p, s), timeMs, moves: s.moves, mistakes: 0, hintsUsed: s.hintsUsed }),
    compare: compareBy['first-to-solve'],
  },
  generate,
  createState: () => ({ chain: [], error: null, moves: 0, hintsUsed: 0 }),
  applyMove,
  isStep: (a, b) => a.chain.length !== b.chain.length,
  isSolved,
  hint: (p, s) => (isSolved(p, s) ? null : { kind: 'hint' }),
  nudge: (p, s, lv) => ladderNudge(p, s, lv),
  describeSolution: (p) => (shortestPath(p.start, p.target) ?? []).map(displayWord).join(' ← '),
  serializePuzzle: (p) => JSON.stringify(p),
  deserializePuzzle: (raw) => JSON.parse(raw) as LadderPuzzle,
  serializeState: (s) => JSON.stringify(s),
  deserializeState: (raw) => JSON.parse(raw) as LadderState,
};

/** Which letter to change next, not what to change it to. */
export function ladderNudge(p: LadderPuzzle, s: LadderState, level = 0): string | null {
  const from = last(p, s);
  const path = shortestPath(from, p.target, behind(p, s));
  if (!path || path.length < 2) return 'מהמילה הזאת אי אפשר להמשיך אל היעד. כדאי לבטל את הצעד האחרון ולנסות כיוון אחר.';
  const next = path[1]!;
  const k = [...from].findIndex((ch, i) => ch !== next[i]);
  const place = ['הראשונה', 'השנייה', 'השלישית', 'הרביעית'][k] ?? `במקום ${k + 1}`;
  if (level === 0) return `בצעד הבא כדאי לשנות את האות ${place} (מימין). ${path.length === 2 ? 'זה הצעד האחרון!' : `משם אפשר לסיים בעוד ${path.length - 2 === 1 ? 'צעד אחד' : `${path.length - 2} צעדים`}.`}`;
  const right = [...next][k]!;
  if (level >= 2) return `את האות ${place} (מימין) מחליפים ב־${right}, ומקבלים את המילה ${displayWord(next)}.`;
  const others = [...'אבגדהוזחטיכלמנסעפצקרשת'].filter((ch) => ch !== right && ch !== [...from][k]);
  const seed = [...next].reduce((n, ch) => n * 13 + ch.charCodeAt(0), 3) >>> 0;
  const opts = [right, others[seed % others.length]!, others[(seed + 1 + ((seed >>> 3) % (others.length - 1))) % others.length]!].sort((a, b) => ((a.charCodeAt(0) * 5 + seed) % 11) - ((b.charCodeAt(0) * 5 + seed) % 11));
  return `את האות ${place} (מימין) כדאי להחליף באחת מ: ${opts.join(', ')}.`;
}
