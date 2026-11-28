import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { BANK, crossword } from './index';

describe('crossword', () => {
  it.each(DIFFICULTIES)('level %i: a connected grid where every run of letters is a real entry', (d) => {
    for (let i = 0; i < 8; i++) {
      const p = crossword.generate(createRng(`cw-${d}-${i}`), d);
      expect(p.entries.length).toBeGreaterThanOrEqual(4 + d);
      for (const e of p.entries) expect(e.cells.map((c) => p.solution[c]).join('')).toBe(e.answer);
      // Every maximal horizontal and vertical run of 2+ letters must be one of the entries.
      const runs: string[] = [];
      const scan = (cells: number[]) => {
        let run: number[] = [];
        for (const c of [...cells, -1]) {
          if (c >= 0 && p.solution[c]) run.push(c);
          else {
            if (run.length > 1) runs.push(run.join(','));
            run = [];
          }
        }
      };
      for (let r = 0; r < p.rows; r++) scan(Array.from({ length: p.cols }, (_, c) => r * p.cols + c));
      for (let c = 0; c < p.cols; c++) scan(Array.from({ length: p.rows }, (_, r) => r * p.cols + c));
      expect(new Set(runs)).toEqual(new Set(p.entries.map((e) => e.cells.join(','))));
    }
  });

  it('every clue square is free and touches the start of its answer', () => {
    for (let i = 0; i < 12; i++) {
      const p = crossword.generate(createRng(`clue-${i}`), 4);
      for (const e of p.entries) {
        expect(p.solution[e.clueCell]).toBe('');
        const [r0, c0] = [Math.floor(e.clueCell / p.cols), e.clueCell % p.cols];
        const [r1, c1] = [Math.floor(e.cells[0]! / p.cols), e.cells[0]! % p.cols];
        expect(Math.abs(r0 - r1) + Math.abs(c0 - c1)).toBe(1);
      }
      for (const c of p.clueCells) expect(c.entries.length).toBeLessThanOrEqual(2);
    }
  });

  it('fills most of the board', () => {
    const p = crossword.generate(createRng('dense'), 3);
    const letters = p.solution.filter(Boolean).length;
    const clueSquares = p.clueCells.length;
    console.log('density', letters, clueSquares, p.rows * p.cols);
    expect((letters + clueSquares) / (p.rows * p.cols)).toBeGreaterThan(0.6);
  });

  it('checks, reveals and solves', () => {
    const p = crossword.generate(createRng('solve'), 2);
    let s = crossword.createState(p);
    const cell = p.entries[0]!.cells[0]!;
    s = crossword.applyMove(p, s, { kind: 'type', cell, letter: p.solution[cell] === 'א' ? 'ב' : 'א' });
    s = crossword.applyMove(p, s, { kind: 'check' });
    expect(s.wrong).toEqual([cell]);
    expect(s.mistakes).toBe(1);
    for (let m = crossword.hint!(p, s); m; m = crossword.hint!(p, s)) s = crossword.applyMove(p, s, m);
    expect(crossword.isSolved(p, s)).toBe(true);
  });

  it('accepts a final letter for its regular form', () => {
    const p = crossword.generate(createRng('final'), 3);
    const cell = p.solution.findIndex((ch) => 'כמנפצ'.includes(ch) && ch !== '');
    if (cell < 0) return;
    const finals: Record<string, string> = { 'כ': 'ך', 'מ': 'ם', 'נ': 'ן', 'פ': 'ף', 'צ': 'ץ' };
    const s = crossword.applyMove(p, crossword.createState(p), { kind: 'type', cell, letter: finals[p.solution[cell]!]! });
    expect(s.letters[cell]).toBe(p.solution[cell]);
  });
});

describe('variants', () => {
  it('the main grid uses plain definitions and the English grid only English ones', async () => {
    const { englishCrossword } = await import('./index');
    const { ENGLISH } = await import('./english');
    const plain = new Set(BANK.map((e) => e[1]));
    const english = new Set(Object.values(ENGLISH));
    for (const d of [1, 3, 5] as const) {
      const a = crossword.generate(createRng(`pl${d}`), d);
      expect(a.entries.every((e) => !e.short.includes('___'))).toBe(true);
      expect(a.entries.filter((e) => plain.has(e.short)).length).toBeGreaterThan(0);
      const b = englishCrossword.generate(createRng(`en${d}`), d);
      expect(b.entries.every((e) => english.has(e.clue))).toBe(true);
      expect(b.entries.length).toBeGreaterThan(8);
    }
  });

  it('auto-check marks a wrong letter at once and counts it', () => {
    const p = crossword.generate(createRng('auto'), 2);
    let s = crossword.applyMove(p, crossword.createState(p), { kind: 'auto', on: true });
    const cell = p.entries[0]!.cells[0]!;
    s = crossword.applyMove(p, s, { kind: 'type', cell, letter: p.solution[cell] === 'א' ? 'ב' : 'א' });
    expect(s.wrong).toEqual([cell]);
    expect(s.mistakes).toBe(1);
    s = crossword.applyMove(p, s, { kind: 'type', cell, letter: p.solution[cell]! });
    expect(s.wrong).toEqual([]);
  });
});
