import { createRng, DIFFICULTIES, setDealSeed } from '@krazy/game-sdk';
import { LETTERS } from '@krazy/lexicon';
import { describe, expect, it } from 'vitest';
import { hangman, lettersOf, livesLeft, missesOf, type HangmanPuzzle } from './index';

const at = (word: string, more: Partial<HangmanPuzzle> = {}): HangmanPuzzle => ({ word, kind: 'thing', lives: 3, given: [], kindAfter: 0, difficulty: 2, ...more });
const play = (p: HangmanPuzzle, letters: string) => [...letters].reduce((s, letter) => hangman.applyMove(p, s, { kind: 'guess', letter }), hangman.createState(p));

describe('hangman', () => {
  it('opens a letter everywhere it is, a final letter included', () => {
    const p = at('מים');
    expect(hangman.isSolved(p, play(p, 'םי'))).toBe(true);
    expect(missesOf(p, play(p, 'ם'))).toEqual([]);
  });
  it('a letter that is not there costs one balloon, and only once', () => {
    const p = at('שולחן');
    const s = play(p, 'בב');
    expect(livesLeft(p, s)).toBe(2);
    expect(hangman.isOver!(p, play(p, 'בגד'))).toBe(true);
    expect(play(p, 'בגדש').guessed).toHaveLength(3);
  });
  it('spaces and hyphens need no guessing', () => {
    const p = at('לב זהב');
    expect(hangman.isSolved(p, play(p, 'לבזה'))).toBe(true);
  });
  it('nobody drops out of a match', () => {
    const p = hangman.endless!(at('שולחן'));
    expect(hangman.isOver!(p, play(p, 'בגדהז'))).toBe(false);
  });
  it('hints finish the word, one letter each', () => {
    const p = at('שולחן');
    let s = hangman.createState(p);
    for (let m = hangman.hint!(p, s); m; m = hangman.hint!(p, s)) s = hangman.applyMove(p, s, m);
    expect(hangman.isSolved(p, s)).toBe(true);
    expect(s.hintsUsed).toBe(5);
  });
  it('thirty different words at every level, each of them writable on the keyboard', () => {
    for (const d of DIFFICULTIES) {
      const words = Array.from({ length: 30 }, (_, i) => {
        const seed = `stage:hangman:${(d - 1) * 30 + i + 1}`;
        setDealSeed(seed);
        return hangman.generate(createRng(seed), d);
      });
      setDealSeed('');
      expect(new Set(words.map((p) => p.word)).size).toBe(30);
      for (const p of words) {
        expect(p.word).toMatch(/^[א-ת׳ ־]+$/);
        expect(lettersOf(p.word).every((l) => LETTERS.includes(l))).toBe(true);
        expect(hangman.isSolved(p, hangman.createState(p))).toBe(false);
      }
    }
  });
  it('the nudges never name a letter of the word', () => {
    const p = at('כדור');
    expect(hangman.nudge!(p, play(p, 'ו'), 1)).toContain('3');
  });
});
