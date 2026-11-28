import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { evaluate, keyboardMarks, wordle, type WordleMove, type WordlePuzzle, type WordleState } from './index';

const typeWord = (p: WordlePuzzle, s: WordleState, word: string): WordleState => {
  let state = s;
  for (const ch of word) state = wordle.applyMove(p, state, { kind: 'type', letter: ch });
  return wordle.applyMove(p, state, { kind: 'submit' } as WordleMove);
};

describe('evaluate', () => {
  it('marks correct, present and absent', () => {
    expect(evaluate('אבגדה', 'אגבוז')).toEqual(['correct', 'present', 'present', 'absent', 'absent']);
  });

  it('handles repeated letters like Wordle does', () => {
    // Only one מ in the answer: the second מ in the guess is absent.
    expect(evaluate('ממתינ', 'מלכות')).toEqual(['correct', 'absent', 'present', 'absent', 'absent']);
    expect(evaluate('אאאבב', 'באאאב')).toEqual(['present', 'correct', 'correct', 'present', 'correct']);
  });
});

describe('wordle', () => {
  const puzzle = wordle.generate(createRng('daily:2026-12-28:wordle:3'), 3);

  it('is deterministic per seed', () => {
    expect(wordle.generate(createRng('daily:2026-12-28:wordle:3'), 3)).toEqual(puzzle);
  });

  it('easy levels draw from the most common words', () => {
    for (let i = 0; i < 20; i++) {
      const p = wordle.generate(createRng(`easy-${i}`), 1);
      expect(p.answer).toHaveLength(5);
    }
  });

  it('rejects short and unknown words without using a guess', () => {
    let s = wordle.createState(puzzle);
    s = wordle.applyMove(puzzle, s, { kind: 'type', letter: 'א' });
    s = wordle.applyMove(puzzle, s, { kind: 'submit' });
    expect(s.error).toBe('short');
    s = typeWord(puzzle, wordle.createState(puzzle), 'שששששש');
    expect(s.error).toBe('unknown');
    expect(s.guesses).toHaveLength(0);
  });

  it('plays an unknown word when it is confirmed a second time', () => {
    let s = typeWord(puzzle, wordle.createState(puzzle), 'צפרתי');
    expect(s.error).toBe('unknown');
    s = wordle.applyMove(puzzle, s, { kind: 'submit' });
    expect(s.guesses).toEqual(['צפרתי']);
    expect(s.error).toBe(null);
  });

  it('accepts final letters as typed and wins on the answer', () => {
    let s = typeWord(puzzle, wordle.createState(puzzle), 'אנשים');
    expect(s.guesses[0]).toBe('אנשימ');
    s = typeWord(puzzle, s, puzzle.answer);
    expect(wordle.isSolved(puzzle, s)).toBe(true);
    const r = wordle.competition.result(puzzle, s, 30_000);
    expect(r).toMatchObject({ solved: true, attempts: 2 });
    expect(wordle.competition.progress(puzzle, s)).toBe(1);
  });

  it('ends after six wrong guesses', () => {
    const p: WordlePuzzle = { answer: 'עכשיו', maxGuesses: 6, difficulty: 1 };
    let s = wordle.createState(p);
    for (let i = 0; i < 6; i++) s = typeWord(p, s, 'אנשים');
    expect(wordle.isOver!(p, s)).toBe(true);
    expect(wordle.isSolved(p, s)).toBe(false);
    expect(typeWord(p, s, 'עכשיו')).toBe(s);
    expect(wordle.competition.result(p, s, 1).attempts).toBe(7);
  });

  it('hints reveal unknown positions without counting as a guess', () => {
    const p: WordlePuzzle = { answer: 'עכשיו', maxGuesses: 6, difficulty: 1 };
    let s = wordle.applyMove(p, wordle.createState(p), { kind: 'reveal' });
    expect(s.revealed).toEqual([0]);
    s = typeWord(p, s, 'עכשיו');
    expect(wordle.competition.result(p, s, 1).attempts).toBe(1);
    expect(wordle.competition.result(p, s, 1).hintsUsed).toBe(1);
  });

  it('colors the keyboard with the best mark per letter', () => {
    const p: WordlePuzzle = { answer: 'אנשימ', maxGuesses: 6, difficulty: 1 };
    const s = typeWord(p, wordle.createState(p), 'עכשיו');
    const marks = keyboardMarks(s);
    expect(marks.get('ש')).toBe('correct');
    expect(marks.get('י')).toBe('correct');
    expect(marks.get('ע')).toBe('absent');
  });
});
