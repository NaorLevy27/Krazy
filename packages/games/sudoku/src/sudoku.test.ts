import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { rateSudoku } from './rate';
import { describe, expect, it } from 'vitest';
import { PEERS } from './grid';
import { isUnique, sudoku } from './index';
import { countSolutions } from './solver';

const gen = (seed: string, d: (typeof DIFFICULTIES)[number] = 3) => sudoku.generate(createRng(seed), d);

describe('sudoku generator', () => {
  it('is deterministic per seed', () => {
    expect(gen('daily:2026-12-28:sudoku:3')).toEqual(gen('daily:2026-12-28:sudoku:3'));
  });

  it('builds a valid solution grid', () => {
    const { solution } = gen('valid');
    solution.forEach((d, cell) => {
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(9);
      for (const peer of PEERS[cell]!) expect(solution[peer]).not.toBe(d);
    });
  });

  // Property test: every generated puzzle, at every level, has exactly one solution.
  it.each(DIFFICULTIES)('level %i: 12 seeds, all unique and consistent', (d) => {
    for (let i = 0; i < 12; i++) {
      const puzzle = gen(`prop-${d}-${i}`, d);
      expect(isUnique(puzzle)).toBe(true);
      puzzle.givens.forEach((g, cell) => {
        if (g) expect(g).toBe(puzzle.solution[cell]);
      });
    }
  });

  it('each level needs its own kind of step, and none needs a guess', () => {
    const most = { 1: 1, 2: 1, 3: 2, 4: 3, 5: 4 } as const;
    for (const d of DIFFICULTIES) {
      const boards = Array.from({ length: 5 }, (_, i) => rateSudoku(gen(`rate-${d}-${i}`, d).givens).technique);
      expect(boards.every((t) => t < 5)).toBe(true);
      expect(boards.filter((t) => t === most[d]).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('counts 0 solutions for contradicting givens', () => {
    const bad = new Array<number>(81).fill(0);
    bad[0] = 5;
    bad[1] = 5;
    expect(countSolutions(bad)).toBe(0);
  });
});

describe('sudoku rules', () => {
  const puzzle = gen('rules', 1);
  const empty = puzzle.givens.findIndex((g) => g === 0);
  const right = puzzle.solution[empty]!;
  const wrong = (right % 9) + 1;

  it('ignores moves on givens', () => {
    const given = puzzle.givens.findIndex((g) => g !== 0);
    const s = sudoku.createState(puzzle);
    expect(sudoku.applyMove(puzzle, s, { kind: 'set', cell: given, digit: 1 })).toBe(s);
  });

  it('is pure and counts mistakes', () => {
    const s0 = sudoku.createState(puzzle);
    const s1 = sudoku.applyMove(puzzle, s0, { kind: 'set', cell: empty, digit: wrong });
    expect(s0.values[empty]).toBe(0);
    expect(s1.values[empty]).toBe(wrong);
    expect(s1.mistakes).toBe(1);
    const s2 = sudoku.applyMove(puzzle, s1, { kind: 'set', cell: empty, digit: right });
    expect(s2.mistakes).toBe(1);
  });

  it('placing a digit clears it from peer notes', () => {
    const peer = PEERS[empty]!.find((p) => puzzle.givens[p] === 0)!;
    let s = sudoku.createState(puzzle);
    s = sudoku.applyMove(puzzle, s, { kind: 'note', cell: peer, digit: right });
    expect(s.notes[peer]).toBe(1 << right);
    s = sudoku.applyMove(puzzle, s, { kind: 'set', cell: empty, digit: right });
    expect(s.notes[peer]).toBe(0);
  });

  it('hints until solved, and progress reaches 1', () => {
    let s = sudoku.createState(puzzle);
    expect(sudoku.competition.progress(puzzle, s)).toBe(0);
    for (let move = sudoku.hint!(puzzle, s); move; move = sudoku.hint!(puzzle, s)) {
      s = sudoku.applyMove(puzzle, s, move);
    }
    expect(sudoku.isSolved(puzzle, s)).toBe(true);
    expect(sudoku.competition.progress(puzzle, s)).toBe(1);
    expect(sudoku.competition.result(puzzle, s, 1000).hintsUsed).toBeGreaterThan(0);
  });

  it('round-trips through serialization', () => {
    const s = sudoku.applyMove(puzzle, sudoku.createState(puzzle), { kind: 'set', cell: empty, digit: right });
    expect(sudoku.deserializeState(sudoku.serializeState(s))).toEqual(s);
    expect(sudoku.deserializePuzzle(sudoku.serializePuzzle(puzzle))).toEqual(puzzle);
  });
});
