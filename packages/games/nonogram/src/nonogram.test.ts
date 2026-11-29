import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { cluesOf, lineSolve, nonogram, PICTURES } from './index';
import { LIVES } from './index';

describe('nonogram', () => {
  it('reads clues from a line', () => {
    expect(cluesOf([1, 1, 0, 1, 0, 0, 1, 1, 1])).toEqual([2, 1, 3]);
    expect(cluesOf([0, 0, 0])).toEqual([0]);
  });

  it('every drawing is square and solvable by line logic', () => {
    for (const pic of PICTURES) {
      const n = pic.rows.length;
      expect(pic.rows.every((r) => r.length === n)).toBe(true);
      const sol = pic.rows.flatMap((r) => [...r].map((ch) => (ch === '#' ? 1 : 0)));
      const rows = Array.from({ length: n }, (_, r) => cluesOf(sol.slice(r * n, r * n + n)));
      const cols = Array.from({ length: n }, (_, c) => cluesOf(Array.from({ length: n }, (_, r) => sol[r * n + c]!)));
      expect(lineSolve(n, n, rows, cols), pic.name).toEqual(sol);
    }
  });

  it.each(DIFFICULTIES)('level %i: line logic alone recovers the image', (d) => {
    for (let i = 0; i < 4; i++) {
      const p = nonogram.generate(createRng(`nono-${d}-${i}`), d);
      expect(lineSolve(p.rows, p.cols, p.rowClues, p.colClues)).toEqual([...p.solution]);
    }
  });

  it('draws something new almost every time', () => {
    const titles = new Set<string>();
    const boards = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const p = nonogram.generate(createRng(`variety-${i}`), 4);
      titles.add(p.title);
      boards.add(p.solution.join(''));
    }
    expect(titles.size).toBeGreaterThan(12);
    expect(boards.size).toBeGreaterThan(50);
  });

  it('turns a wrong shade into a cross and counts it', () => {
    const p = nonogram.generate(createRng('wrong'), 2);
    const empty = p.solution.findIndex((v) => v === 0);
    const s = nonogram.applyMove(p, nonogram.createState(p), { kind: 'set', cell: empty, value: 1 });
    expect(s.cells[empty]).toBe(2);
    expect(s.mistakes).toBe(1);
  });

  it('solves by hints', () => {
    const p = nonogram.generate(createRng('hint'), 3);
    let s = nonogram.createState(p);
    for (let m = nonogram.hint!(p, s); m; m = nonogram.hint!(p, s)) s = nonogram.applyMove(p, s, m);
    expect(nonogram.isSolved(p, s)).toBe(true);
  });
});

describe('strikes', () => {
  const p = nonogram.generate(createRng('strikes'), 1);
  const empty = p.solution.findIndex((v) => v === 0);
  const full = p.solution.findIndex((v) => v === 1);

  it('corrects a wrong mark, counts a strike and locks the cell', () => {
    let s = nonogram.createState(p);
    s = nonogram.applyMove(p, s, { kind: 'set', cell: empty, value: 1 });
    expect(s.cells[empty]).toBe(2);
    expect(s.mistakes).toBe(1);
    s = nonogram.applyMove(p, s, { kind: 'set', cell: full, value: 2 });
    expect(s.cells[full]).toBe(1);
    expect(s.mistakes).toBe(2);
    expect(nonogram.applyMove(p, s, { kind: 'set', cell: full, value: 0 })).toBe(s);
  });

  it('ends the game on the third strike', () => {
    let s = nonogram.createState(p);
    const empties = p.solution.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
    for (const cell of empties.slice(0, LIVES)) s = nonogram.applyMove(p, s, { kind: 'set', cell, value: 1 });
    expect(nonogram.isOver!(p, s)).toBe(true);
    expect(nonogram.isSolved(p, s)).toBe(false);
  });

  it('freestyle refuses a wrong mark with a flash, and the choice is only open before the first mark', () => {
    let s = nonogram.applyMove(p, nonogram.createState(p), { kind: 'strikes', on: false });
    s = nonogram.applyMove(p, s, { kind: 'set', cell: empty, value: 1 });
    expect(s.cells[empty]).toBe(0);
    expect(s.flash).toEqual({ cell: empty, n: 1 });
    for (let i = 0; i < 5; i++) s = nonogram.applyMove(p, s, { kind: 'set', cell: empty, value: 1 });
    expect(nonogram.isOver!(p, s)).toBe(false);
    s = nonogram.applyMove(p, s, { kind: 'set', cell: full, value: 1 });
    expect(s.cells[full]).toBe(1);
    expect(nonogram.applyMove(p, s, { kind: 'strikes', on: true })).toBe(s);
  });
});
