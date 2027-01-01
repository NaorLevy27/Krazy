import { describe, expect, it } from 'vitest';
import { wearById } from './avatar';
import { allDolls, DECOR, ROOM_GOODS, ROOM_LIGHTS, ROOM_SIGNS, roomItem } from './dolls';
import { foundSecret, isGolden, secretOf, SECRETS, type SecretRow } from './secrets';
import { SET_DOLL_AT, setState, SETS } from './sets';
import { GROUPS } from './tour';

const at = (day: number, hour: number) => new Date(2027, 0, day, hour).getTime();
const row = (gameId: string, finishedAt: number, x: Partial<SecretRow['result']> & { d?: number } = {}): SecretRow => ({ gameId, difficulty: x.d ?? 3, finishedAt, result: { solved: x.solved ?? true, mistakes: x.mistakes ?? 0, hintsUsed: x.hintsUsed ?? 0 } });

describe('the sets', () => {
  it('each part is a real thing, in one set only', () => {
    const wear = SETS.flatMap((s) => s.wear);
    expect(new Set(wear).size).toBe(wear.length);
    for (const s of SETS) {
      for (const w of s.wear) expect(wearById(w), w).toBeTruthy(), expect(wearById(w)!.arcade ?? false).toBe(false);
      expect(DECOR.some((d) => d.id === s.piece), s.piece).toBe(true);
      expect(ROOM_SIGNS.some((x) => x.id === s.id)).toBe(true);
      expect(ROOM_LIGHTS.find((x) => x.id === s.id)?.set).toBe(s.id);
      expect(GROUPS.some((g) => g.id === s.group)).toBe(true);
    }
    // The light of a set is never sold.
    for (const g of ROOM_GOODS) if (g.kind === 'light') expect(SETS.some((s) => s.id === g.id)).toBe(false);
  });
  it('is whole only with its doll, and the doll is only earned', () => {
    const s = SETS[0]!, owned = new Set([...s.wear.map((w) => `wear:${w}`), roomItem('sign', s.id), roomItem('item', s.piece), `song:${s.song}`]);
    expect(setState(s, owned, new Set())).toMatchObject({ got: 5, whole: false });
    expect(setState(s, owned, new Set([`set:${s.id}`])).whole).toBe(true);
    const played = (n: number) => allDolls({ results: Array.from({ length: n }, (_, i) => ({ ...row('sudoku', at(1, 10) + i), seed: `free:${i}` })), duels: [], passed: [] }, []).find((d) => d.id === `set:${s.id}`)!;
    expect(played(SET_DOLL_AT[0] - 1).tier).toBe(0);
    expect(played(SET_DOLL_AT[0])).toMatchObject({ tier: 1, next: SET_DOLL_AT[1] });
  });
});

describe('the secret of the month', () => {
  it('each is something to wear that nobody sells', () => {
    for (const s of SECRETS) expect(wearById(s.wear)?.arcade, s.wear).toBe(true);
  });
  it('is found by what its riddle says, in its month', () => {
    const games = ['sudoku', 'zip', 'wordle'].map((g, i) => row(g, at(4, 10 + i)));
    expect(foundSecret('2027-01', games)).toBe(true);
    expect(foundSecret('2027-01', [games[0]!, row('zip', at(4, 11), { mistakes: 1 }), games[2]!])).toBe(false);
    expect(secretOf('2027-02').done([row('zip', at(3, 7)), row('zip', at(3, 22))])).toBe(true);
    expect(secretOf('2027-02').done([row('zip', at(3, 7)), row('zip', at(4, 22))])).toBe(false);
    expect(secretOf('2027-03').done([row('zip', 1, { solved: false }), row('zip', 2)])).toBe(true);
    expect(secretOf('2027-04').done([1, 2, 4].map((d) => row('zip', at(3, 8 + d), { d })))).toBe(true);
    expect(secretOf('2027-05').done(GROUPS.map((g, i) => row(g.games[0], at(3, 8 + i))))).toBe(true);
    expect(secretOf('2027-06').done([row('zip', 1, { d: 5, hintsUsed: 1 })])).toBe(false);
    expect(secretOf('2027-06').done([row('zip', 1, { d: 5 })])).toBe(true);
  });
  it('a machine is golden with the highest badge and every level', () => {
    expect(isGolden(4, new Set([1, 2, 3, 4, 5]))).toBe(true);
    expect(isGolden(4, new Set([1, 2, 3, 5]))).toBe(false);
    expect(isGolden(3, new Set([1, 2, 3, 4, 5]))).toBe(false);
  });
});
