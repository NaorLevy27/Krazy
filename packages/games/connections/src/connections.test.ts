import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { GROUPS } from './bank';
import { closeness, connections, MAX_MISTAKES } from './index';

describe('connections', () => {
  it('every group has at least four members and no duplicates', () => {
    for (const g of GROUPS) {
      expect(g.members.length, g.name).toBeGreaterThanOrEqual(4);
      expect(new Set(g.members).size, g.name).toBe(g.members.length);
    }
  });

  it.each(DIFFICULTIES)('level %i: sixteen words, each in exactly one shown group', (d) => {
    for (let i = 0; i < 30; i++) {
      const p = connections.generate(createRng(`cn-${d}-${i}`), d);
      expect(new Set(p.words).size).toBe(16);
      const shown = p.groups.map((g) => GROUPS.find((x) => x.name === g.name)!);
      for (const w of p.words) expect(shown.filter((g) => g.members.includes(w))).toHaveLength(1);
    }
  });

  it('solves a group, counts misses, and ends after four', () => {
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
