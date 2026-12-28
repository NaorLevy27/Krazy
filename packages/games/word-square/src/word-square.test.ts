import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { wordSquare } from './index';

describe('word square', () => {
  it.each(DIFFICULTIES)('level %i: rows and columns are clued words', (d) => {
    for (let i = 0; i < 6; i++) {
      const p = wordSquare.generate(createRng(`wsq-${d}-${i}`), d);
      const cols = p.rows.map((_, c) => p.rows.map((r) => r[c]).join(''));
      expect(cols).toEqual([...p.cols]);
      expect(p.rowClues.every(Boolean) && p.colClues.every(Boolean)).toBe(true);
      expect(p.symmetric).toBe(d === 1 || d === 4);
      expect(p.rows.length).toBe(d >= 4 ? 4 : 3);
    }
  });

  it('solves by hints', () => {
    const p = wordSquare.generate(createRng('h'), 4);
    let s = wordSquare.createState(p);
    for (let m = wordSquare.hint!(p, s); m; m = wordSquare.hint!(p, s)) s = wordSquare.applyMove(p, s, m);
    expect(wordSquare.isSolved(p, s)).toBe(true);
  });
});
