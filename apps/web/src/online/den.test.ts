import { describe, expect, it } from 'vitest';
import { PLAIN, type RoomCard } from '../app/room';
import { registry } from '../app/games';
import { denOf, readDen } from './den';

const [g1, g2, g3] = registry.list().map((g) => g.meta.id) as [string, string, string];
const room = {
  v: 1, name: 'נאור', avatar: {}, decor: [], times: {},
  look: { ...PLAIN, frame: 'pirates', sign: 'א'.repeat(14) },
  machines: [{ game: g1, rank: 2, points: 50, best: null }, { game: g2, rank: 4, points: 900, gold: true, best: null }, { game: g3, rank: 4, points: 950, best: null }],
  dolls: [{ id: 'league:2026-12', kind: 'league', tier: 3, at: 5, n: 900, next: null, week: { key: '2026-12-07', league: 2, place: 1, of: 3 } }],
} as unknown as RoomCard;

describe('the arcade behind a player in a match', () => {
  it('goes over the net and comes back the same, and is small', () => {
    const den = denOf(room, ['cosmos', 'pirates']);
    expect(den.top).toEqual([[g2, 5], [g3, 4]]);
    expect(den.set).toBe('pirates');
    expect(readDen(JSON.parse(JSON.stringify({ den })))).toEqual(den);
    expect(JSON.stringify(den).length).toBeLessThan(600);
  });
  it('whatever is unknown here falls back', () => {
    expect(readDen({})).toBeNull();
    expect(readDen({ den: { wall: 'x', top: [['nothing', 9], [g1, 99]], doll: { kind: 'set', set: 'none' }, set: 'none' } })).toMatchObject({ wall: PLAIN.wall, top: [[g1, 5]], doll: null, set: null });
  });
});
