import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { byId } from '@krazy/geo';
import { describe, expect, it } from 'vitest';
import { bestRoute, between, distancesFrom, fitOf, linked, maxGuesses, pairs, travle, type TravlePuzzle, type TravleState } from './index';

const empty: TravleState = { guesses: [], given: [], moves: 0, hintsUsed: 0 };
const id = (en: string) => [...byId.values()].find((c) => c.en === en)!.id;
const FR = id('France');
const PL = id('Poland');
const DE = id('Germany');
const IT = id('Italy');
const ES = id('Spain');

describe('דרכון', () => {
  it('has puzzles at every level, each with a route of the promised length', () => {
    const span: Record<number, [number, number]> = { 1: [1, 2], 2: [2, 3], 3: [3, 4], 4: [4, 5], 5: [5, 7] };
    for (const d of DIFFICULTIES) {
      expect(pairs(d).length, `level ${d}`).toBeGreaterThanOrEqual(20);
      for (let i = 0; i < 30; i++) {
        const p = travle.generate(createRng(`t${d}:${i}`), d);
        const n = between(p);
        expect(n).toBeGreaterThanOrEqual(span[d]![0]);
        expect(n).toBeLessThanOrEqual(span[d]![1]);
        expect(p.start).not.toBe(p.target);
      }
    }
  });

  it('is the same puzzle for the same seed', () => {
    expect(travle.generate(createRng('x'), 3)).toEqual(travle.generate(createRng('x'), 3));
  });

  it('measures routes by land borders', () => {
    expect(distancesFrom(FR).get(DE)).toBe(1);
    expect(distancesFrom(FR).get(PL)).toBe(2);
  });

  it('colours a guess by how it fits the route', () => {
    const p: TravlePuzzle = { start: FR, target: PL, difficulty: 2 };
    expect(fitOf(p, DE)).toBe('path');
    expect(fitOf(p, ES)).toBe('far');
    // Italy borders France, but going through it to Poland takes more crossings.
    expect(fitOf(p, IT)).not.toBe('path');
  });

  it('is won once the named countries link the two, in any order', () => {
    const p: TravlePuzzle = { start: ES, target: PL, difficulty: 3 };
    expect(linked(p, empty)).toBe(false);
    let s = travle.applyMove(p, empty, { kind: 'guess', id: DE });
    expect(travle.isSolved(p, s)).toBe(false);
    s = travle.applyMove(p, s, { kind: 'guess', id: FR });
    expect(travle.isSolved(p, s)).toBe(true);
    expect(travle.competition.result(p, s, 1000).mistakes).toBe(0);
    expect(travle.competition.rate!(travle.competition.result(p, s, 1000)).rating).toBe(3);
  });

  it('ignores the endpoints, repeats and unknown ids', () => {
    const p: TravlePuzzle = { start: ES, target: PL, difficulty: 3 };
    const s = travle.applyMove(p, empty, { kind: 'guess', id: DE });
    expect(travle.applyMove(p, s, { kind: 'guess', id: DE })).toBe(s);
    expect(travle.applyMove(p, s, { kind: 'guess', id: ES })).toBe(s);
    expect(travle.applyMove(p, s, { kind: 'guess', id: 'nope' })).toBe(s);
  });

  it('ends when the guesses run out', () => {
    const p: TravlePuzzle = { start: ES, target: PL, difficulty: 1 };
    let s = empty;
    const far = [...byId.values()].filter((c) => c.globe && fitOf(p, c.id) === 'far' && c.id !== p.start && c.id !== p.target);
    for (const c of far.slice(0, maxGuesses(p))) s = travle.applyMove(p, s, { kind: 'guess', id: c.id });
    expect(travle.isOver!(p, s)).toBe(true);
    expect(travle.isSolved(p, s)).toBe(false);
  });

  it('hints follow the route through what she already named, one country at a time', () => {
    const p: TravlePuzzle = { start: ES, target: PL, difficulty: 3 };
    let s = travle.applyMove(p, empty, { kind: 'guess', id: DE });
    expect(bestRoute(p, s)).toEqual([FR, DE]);
    s = travle.applyMove(p, s, { kind: 'hint' });
    expect(s.given).toEqual([FR]);
    expect(travle.isSolved(p, s)).toBe(true);
    expect(travle.competition.rate!(travle.competition.result(p, s, 1000)).rating).toBe(2);
  });

  it('can always be solved by hints alone', () => {
    for (const d of DIFFICULTIES)
      for (let i = 0; i < 10; i++) {
        const p = travle.generate(createRng(`h${d}:${i}`), d);
        let s = empty;
        for (let k = 0; k < 10 && !travle.isSolved(p, s); k++) s = travle.applyMove(p, s, { kind: 'hint' });
        expect(travle.isSolved(p, s)).toBe(true);
        expect(s.given.length).toBe(between(p));
      }
  });

  it('writes the solution as a route of Hebrew names', () => {
    const text = travle.describeSolution!({ start: ES, target: PL, difficulty: 3 });
    expect(text.startsWith('ספרד')).toBe(true);
    expect(text.split(' ← ')).toHaveLength(4);
  });
});
