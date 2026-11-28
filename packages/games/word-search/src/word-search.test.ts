import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { lineCells, wordSearch } from './index';

const spell = (letters: readonly string[], cells: number[]) => cells.map((c) => letters[c]).join('');

describe('word search', () => {
  it.each(DIFFICULTIES)('level %i: every word lies on a straight line, exactly as listed', (d) => {
    for (let i = 0; i < 6; i++) {
      const p = wordSearch.generate(createRng(`ws-${d}-${i}`), d);
      for (const w of p.words) expect(spell(p.letters, lineCells(p.size, w.start, w.end)!)).toBe(w.word);
      expect(p.letters).toHaveLength(p.size * p.size);
    }
  });

  it('accepts a word dragged either way, and ignores wrong lines', () => {
    const p = wordSearch.generate(createRng('drag'), 3);
    const w = p.words[0]!;
    let s = wordSearch.createState(p);
    s = wordSearch.applyMove(p, s, { kind: 'select', from: w.end, to: w.start });
    expect(s.found).toEqual([0]);
    s = wordSearch.applyMove(p, s, { kind: 'select', from: 0, to: 1 });
    expect(s.found).toEqual([0]);
  });

  it('level 1 only reads forward or down', () => {
    for (let i = 0; i < 10; i++) {
      const p = wordSearch.generate(createRng(`easy-${i}`), 1);
      for (const w of p.words) expect(w.end).toBeGreaterThan(w.start);
    }
  });

  it('solves by hints', () => {
    const p = wordSearch.generate(createRng('hints'), 4);
    let s = wordSearch.createState(p);
    for (let m = wordSearch.hint!(p, s); m; m = wordSearch.hint!(p, s)) s = wordSearch.applyMove(p, s, m);
    expect(wordSearch.isSolved(p, s)).toBe(true);
  });
});
