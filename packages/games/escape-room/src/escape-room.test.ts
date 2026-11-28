import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { escapeRoom } from './index';

describe('escape room', () => {
  it.each(DIFFICULTIES)('level %i: more locks as it gets harder, the code last, each answer consistent', (d) => {
    for (let i = 0; i < 10; i++) {
      const p = escapeRoom.generate(createRng(`er-${d}-${i}`), d);
      expect(p.locks).toHaveLength({ 1: 4, 2: 5, 3: 5, 4: 6, 5: 7 }[d]);
      expect(p.locks[p.locks.length - 1]!.kind).toBe('code');
      expect(p.locks[p.locks.length - 1]!.answer).toHaveLength(d >= 5 ? 4 : 3);
      for (const lock of p.locks) {
        if (lock.kind === 'cipher') expect(lock.lines[0]).not.toBe(lock.answer);
        if (lock.kind === 'anagram') expect([...lock.lines[0]!.replace(/ /g, '')].sort().join('')).toBe([...lock.answer].sort().join(''));
        if (lock.kind === 'code') expect(new Set(lock.answer).size).toBe(lock.answer.length);
      }
    }
  });

  it('wrong answers count, right ones open the next lock, hints finish the room', () => {
    const p = escapeRoom.generate(createRng('play'), 3);
    let s = escapeRoom.createState(p);
    s = escapeRoom.applyMove(p, s, { kind: 'answer', text: 'zzz' === p.locks[0]!.answer ? 'y' : '9999999' });
    expect(s.mistakes).toBe(1);
    s = escapeRoom.applyMove(p, s, { kind: 'answer', text: p.locks[0]!.answer });
    expect(s.at).toBe(1);
    for (let m = escapeRoom.hint!(p, s); m; m = escapeRoom.hint!(p, s)) s = escapeRoom.applyMove(p, s, m);
    expect(escapeRoom.isSolved(p, s)).toBe(true);
  });
});
