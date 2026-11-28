import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { byId } from '@krazy/geo';
import { describe, expect, it } from 'vitest';
import { bordle, LIVES, neighborsOf, pool } from './index';

describe('bordle', () => {
  it('every level has plenty of countries to ask about', () => {
    for (const d of DIFFICULTIES) expect(pool(d).length).toBeGreaterThan(15);
  });

  it('Israel borders Egypt, Jordan, Lebanon and Syria', () => {
    const il = [...byId.values()].find((c) => c.he === 'ישראל')!;
    expect(il.neighbors.map((id) => byId.get(id)!.he).sort()).toEqual(['ירדן', 'לבנון', 'מצרים', 'סוריה']);
  });

  it('is solved by naming every neighbour and lost after the lives run out', () => {
    const p = bordle.generate(createRng('b1'), 3);
    let s = bordle.createState(p);
    for (const id of neighborsOf(p)) s = bordle.applyMove(p, s, { kind: 'guess', id });
    expect(bordle.isSolved(p, s)).toBe(true);

    let t = bordle.createState(p);
    const strangers = [...byId.keys()].filter((id) => id !== p.answer && !neighborsOf(p).includes(id));
    for (const id of strangers.slice(0, LIVES[3])) t = bordle.applyMove(p, t, { kind: 'guess', id });
    expect(bordle.isOver!(p, t)).toBe(true);
    expect(bordle.isSolved(p, t)).toBe(false);
  });
});
