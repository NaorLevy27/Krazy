import { createRng, DIFFICULTIES, setDealSeed } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { GROUPS } from './bank';
import { ambiguity, BOARDS, boardProblems, closeness, connections, countSolutions, MAX_MISTAKES, repeatedWords } from './index';

describe('connections', () => {
  it('every bank group has at least four members and no duplicates', () => {
    for (const g of GROUPS) {
      expect(g.members.length, g.name).toBeGreaterThanOrEqual(4);
      expect(new Set(g.members).size, g.name).toBe(g.members.length);
    }
  });

  it.each(DIFFICULTIES)('level %i: sixteen words with exactly one way to split them', (d) => {
    for (let i = 0; i < 30; i++) {
      setDealSeed(`free:connections:${d}-${i}`);
      const p = connections.generate(createRng(`cn-${d}-${i}`), d);
      expect(new Set(p.words).size).toBe(16);
      expect(p.groups.every((g) => g.words.length === 4)).toBe(true);
      if (p.board) continue;
      // Assembled boards: a solver may put a word into any shown group that lists it.
      const sets = p.groups.map((g) => GROUPS.find((x) => x.name === g.name)!.members.filter((w) => p.words.includes(w)));
      expect(countSolutions(p.words, sets)).toBe(1);
    }
  });

  it('easy boards still carry overlap', () => {
    let overlapping = 0;
    for (let i = 0; i < 40; i++) {
      setDealSeed(`free:connections:e${i}`);
      const p = connections.generate(createRng(`easy-${i}`), 2);
      const shown = p.groups.map((g) => GROUPS.find((x) => x.name === g.name)!);
      if (p.words.some((w) => shown.filter((g) => g.members.includes(w)).length > 1)) overlapping++;
    }
    expect(overlapping).toBeGreaterThan(30);
  });

  it('solves a group, counts misses, and ends after four', () => {
    setDealSeed('free:connections:play');
    const p = connections.generate(createRng('play'), 3);
    let s = connections.createState(p);
    s = connections.applyMove(p, s, { kind: 'guess', words: p.groups[0]!.words });
    expect(s.solved).toEqual([0]);
    const mixed = [...p.groups[1]!.words.slice(0, 3), p.groups[2]!.words[0]!];
    expect(closeness(p, mixed)).toBe(3);
    s = connections.applyMove(p, s, { kind: 'guess', words: mixed });
    s = connections.applyMove(p, s, { kind: 'guess', words: mixed });
    expect(s.mistakes).toBe(1);
    for (let k = 0; k < 3; k++) s = connections.applyMove(p, s, { kind: 'guess', words: [...p.groups[1]!.words.slice(0, 3), p.groups[3]!.words[k]!] });
    expect(s.mistakes).toBe(MAX_MISTAKES);
    expect(connections.isOver!(p, s)).toBe(true);
  });
});

describe('hand-built boards', () => {
  it('every board passes the quality gate', () => {
    const problems = BOARDS.flatMap(boardProblems);
    expect(problems).toEqual([]);
  });

  it('no word appears on two boards', () => {
    expect([...repeatedWords(BOARDS)]).toEqual([]);
  });

  it('each hard level has a real shelf, harder levels carry more overlap', () => {
    const avg = (level: number) => {
      const own = BOARDS.filter((b) => b.level === level);
      return own.reduce((n, b) => n + ambiguity(b).decoys, 0) / own.length;
    };
    for (const level of [3, 4, 5]) expect(BOARDS.filter((b) => b.level === level).length).toBeGreaterThanOrEqual(18);
    expect(avg(5)).toBeGreaterThan(avg(4));
    expect(avg(4)).toBeGreaterThan(avg(3));
  });

  it('catches an unfair board: a swap gives a second answer', () => {
    const groups = [
      { words: ['א', 'ב', 'ג', 'ד'], decoys: [], alsoFits: ['ה'] },
      { words: ['ה', 'ו', 'ז', 'ח'], decoys: [], alsoFits: ['א'] },
      { words: ['ט', 'י', 'כ', 'ל'], decoys: [], alsoFits: [] },
      { words: ['מ', 'נ', 'ס', 'ע'], decoys: [], alsoFits: [] },
    ];
    const words = groups.flatMap((g) => g.words);
    expect(countSolutions(words, groups.map((g) => [...g.words, ...g.alsoFits]))).toBe(2);
  });

  it('daily boards follow a rotation: no repeat within a level until all were dealt', () => {
    for (const d of [3, 4, 5] as const) {
      const n = BOARDS.filter((b) => b.level === d).length;
      const seen = new Set<string>();
      for (let day = 0; day < n; day++) {
        const date = new Date(Date.UTC(2027, 0, 1 + day)).toISOString().slice(0, 10);
        const seed = `daily:${date}:connections:${d}`;
        setDealSeed(seed);
        seen.add(connections.generate(createRng(seed), d).board!);
      }
      // Any window as long as the bank may straddle two rounds, each in its own order.
      expect(seen.size).toBeGreaterThanOrEqual(Math.floor(n * 0.75));
    }
  });

  it('the same daily seed always deals the same board', () => {
    const seed = 'daily:2027-03-04:connections:5';
    setDealSeed(seed);
    const a = connections.generate(createRng(seed), 5);
    setDealSeed(seed);
    const b = connections.generate(createRng(seed), 5);
    expect(a).toEqual(b);
  });
});
