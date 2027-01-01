import { SETS, SKILL_DOLLS, STORY } from '@krazy/economy';
import { STATUE, statueDots, statueIds } from '@krazy/ui';
import { describe, expect, it } from 'vitest';
import { registry } from '../app/games';

const all = [...registry.list().map((g) => g.meta.id), ...SKILL_DOLLS.map((s) => `skill:${s.id}`), ...SETS.map((s) => `set:${s.id}`), ...STORY.map((_, i) => `story:${i}`), 'league', 'season'];
describe('the statues', () => {
  it('there is one of its own for every game and every achievement, and none besides', () => {
    expect([...statueIds].sort()).toEqual([...all].sort());
    expect(new Set(all.map((id) => statueDots(id, 1).join())).size).toBe(all.length);
  });
  it.each(all)('%s stands on its base and is big enough to read', (id) => {
    const dots = statueDots(id, 2), row = (y: number) => dots.slice(y * STATUE.w, (y + 1) * STATUE.w).filter((c) => c && c !== '#120a34').length;
    expect(row(23)).toBeGreaterThan(1);
    expect(Array.from({ length: 24 }, (_, y) => row(y)).reduce((a, b) => a + b)).toBeGreaterThan(70);
  });
});
