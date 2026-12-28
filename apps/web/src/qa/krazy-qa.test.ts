/*
 * Krazy QA kit. Run:
 *   pnpm --filter @krazy/web exec vitest run src/qa
 * Each test names the finding (KZ-…) it guards. A failing test = the bug is back.
 */
import { createRng, setDealSeed, stageDifficulty, stageSeed, type AnyGameModule, type Difficulty } from '@krazy/game-sdk';
import { cluesByAnswer, crossword, puzzleProblems, type CrosswordPuzzle } from '@krazy/game-crossword';
import { ladderLexicon, normalize, WORDLE_EASY, WORDLE_HARD, WORDLE_MEDIUM } from '@krazy/lexicon';
import { describe, expect, it } from 'vitest';
import { registry } from '../app/games';
import { rewardFor } from '../app/rewards';
import { GAME_COLORS } from '../games/shared/GameTools';
import words from './words.json';

const LEVELS: Difficulty[] = [1, 2, 3, 4, 5];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const stage = (id: string, n: number): any => {
  const seed = stageSeed(id, n);
  setDealSeed(seed);
  return registry.get(id).generate(createRng(seed), stageDifficulty(n));
};
const uniqueStages = (id: string, from: number, count: number, key: (p: any) => string) => // eslint-disable-line @typescript-eslint/no-explicit-any
  new Set(Array.from({ length: count }, (_, i) => key(stage(id, from + i)))).size;

describe('word data', () => {
  it('LADDER-WORDS: the ladder accepts everyday words such as חציל', () => {
    const lex = ladderLexicon();
    expect(words.ladderMustAccept.filter((w) => !lex.isWord(w))).toEqual([]);
  });
  it('LADDER-NAMES: no names or offensive words among the ladder\'s path words', () => {
    const common = new Set(ladderLexicon().common);
    expect(words.ladderNotAnswers.map(normalize).filter((w) => common.has(w))).toEqual([]);
  });
  it('WORDLE-NAMES: no names or offensive words among the Wordle answers', () => {
    const answers = new Set([...WORDLE_EASY, ...WORDLE_MEDIUM, ...WORDLE_HARD]);
    expect(words.wordleNotAnswers.map(normalize).filter((w) => answers.has(w))).toEqual([]);
  });
});

describe('arrowword', () => {
  it('structure: every grid passes puzzleProblems', () => {
    for (const d of LEVELS) for (let i = 0; i < 4; i++) expect(puzzleProblems(crossword.generate(createRng(`qa:${d}:${i}`), d) as CrosswordPuzzle)).toEqual([]);
  });
  it('AMBIGUOUS: no clue text points at two answers of the same length', () => {
    const by = new Map<string, Set<string>>();
    for (const [answer, clues] of cluesByAnswer()) for (const c of clues) {
      const k = `${c.clue}|${answer.length}`;
      by.set(k, (by.get(k) ?? new Set()).add(answer));
    }
    expect([...by].filter(([, a]) => a.size > 1).map(([k]) => k)).toEqual([]);
  });
  it('KNOWN-AMBIGUOUS: clues an editor marked as fitting several answers are gone', () => {
    const bad: [string, string][] = [['שמ', 'בן נח'], ['אי', 'חיית פרא, בישעיהו'], ['דר', 'מתגורר'], ['אמ', 'מילת תנאי'], ['יה', 'סיומת בשמות נביאים']];
    const all = cluesByAnswer();
    expect(bad.filter(([a, c]) => all.get(a)?.some((x) => x.clue === c)).map((x) => x[1])).toEqual([]);
  });
  it('MISTAKES: one keystroke adds at most one mistake, and fixing a wrong word adds none', () => {
    const p = crossword.generate(createRng('qa:mistakes'), 1) as CrosswordPuzzle;
    const e = p.entries.find((x) => x.cells.length >= 4)!;
    let s = crossword.createState(p);
    const wrong = (ch: string) => (ch === 'א' ? 'ב' : 'א');
    let worst = 0;
    const type = (cell: number, letter: string) => {
      const before = s.mistakes;
      s = crossword.applyMove(p, s, { kind: 'type', cell, letter });
      worst = Math.max(worst, s.mistakes - before);
    };
    e.cells.forEach((c) => type(c, wrong(p.solution[c]!)));
    const afterWrong = s.mistakes;
    e.cells.forEach((c) => type(c, p.solution[c]!));
    expect({ worst, added: s.mistakes - afterWrong }).toEqual({ worst: 1, added: 0 });
  });
});

describe('variety across stages', () => {
  it('ENGLISH-SAME: Krazy stages of the English arrowword differ', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(uniqueStages('english-crossword', 121, 10, (p) => p.entries.map((e: any) => e.answer).join())).toBeGreaterThanOrEqual(9);
  });
  it('SONGS: no song comes back within ten Krazy stages', () => {
    for (const id of ['nachshir', 'nachshir-en']) expect(uniqueStages(id, 121, 10, (p) => JSON.stringify(p.answer ?? p.song ?? p)), id).toBe(10);
  });
  it('TRIVIA: no question comes back within the first five stages', () => {
    const seen: string[] = [];
    for (let n = 1; n <= 5; n++) for (const q of stage('trivia', n).questions) seen.push(JSON.stringify(q.q ?? q.text ?? q.question ?? q));
    expect(new Set(seen).size).toBe(seen.length);
  });
  it('CONNECTIONS-TWICE: sixteen different tiles, whatever apostrophe is used', () => {
    const bad: number[] = [];
    for (let n = 1; n <= 60; n++) {
      const tiles = (stage('connections', n).groups as { words: string[] }[]).flatMap((g) => g.words).map((w) => w.replace(/['׳’]/g, '׳'));
      if (new Set(tiles).size !== tiles.length) bad.push(n);
    }
    expect(bad).toEqual([]);
  });
});

describe('play', () => {
  it('COLOURS: water sort never needs more colours than the palette has', () => {
    const colours = new Set((stage('water-sort', 121).tubes as number[][]).flat());
    expect(colours.size).toBeLessThanOrEqual(GAME_COLORS.length);
  });
  it('MAGNITUDLE-3: a perfect score earns three stars', () => {
    const g = registry.get('magnitudle');
    expect(rewardFor(g, 1, { solved: true, timeMs: 60_000, moves: 5, mistakes: 0, hintsUsed: 0, score: 500 }).rating).toBe(3);
  });
  it('HINT-REPEATS: asking for another hint says something new', () => {
    const same = registry.list().filter((g: AnyGameModule) => {
      if (!g.nudge) return false;
      const p = stage(g.meta.id, 31);
      const s = g.createState(p);
      const a = g.nudge(p, s, 0);
      return a !== null && a === g.nudge(p, s, 1);
    });
    expect(same.map((g) => g.meta.id)).toEqual([]);
  });
  it('solvable: hints alone always finish a stage where the game can reveal', () => {
    for (const id of ['crossword', 'sudoku', 'word-search', 'word-ladder', 'zip', 'flow', 'loops', 'water-sort', 'nonogram', 'word-square', 'connections']) {
      const g = registry.get(id);
      const p = stage(id, 1);
      let s = g.createState(p);
      for (let i = 0; i < 600 && !g.isSolved(p, s); i++) { const m = g.hint!(p, s); if (!m) break; s = g.applyMove(p, s, m); }
      expect(g.isSolved(p, s), id).toBe(true);
    }
  });
});
