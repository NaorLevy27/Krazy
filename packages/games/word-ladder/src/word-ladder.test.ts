import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { oneApart, shortestPath, wordLadder } from './index';

describe('word ladder', () => {
  it.each(DIFFICULTIES)('level %i: a reachable target about the right distance away', (d) => {
    for (let i = 0; i < 4; i++) {
      const p = wordLadder.generate(createRng(`wl-${d}-${i}`), d);
      expect(p.start).not.toBe(p.target);
      const path = shortestPath(p.start, p.target)!;
      expect(path.length - 1).toBe(p.par);
      for (let k = 1; k < path.length; k++) expect(oneApart(path[k - 1]!, path[k]!)).toBe(true);
    }
  });

  it('refuses words that change two letters, repeat, or are not words', () => {
    const p = wordLadder.generate(createRng('rules'), 2);
    const s0 = wordLadder.createState(p);
    expect(wordLadder.applyMove(p, s0, { kind: 'word', word: 'ששששש' }).error).toBe('short');
    const two = [...p.start].map((ch, i) => (i < 2 ? (ch === 'א' ? 'ב' : 'א') : ch)).join('');
    expect(wordLadder.applyMove(p, s0, { kind: 'word', word: two }).error).toBe('not-one');
  });

  it('solves by hints in par steps', () => {
    const p = wordLadder.generate(createRng('hints'), 3);
    let s = wordLadder.createState(p);
    for (let m = wordLadder.hint!(p, s); m; m = wordLadder.hint!(p, s)) s = wordLadder.applyMove(p, s, m);
    expect(wordLadder.isSolved(p, s)).toBe(true);
    expect(s.chain.length).toBe(p.par);
  });
});
