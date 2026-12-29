import { describe, expect, it } from 'vitest';
import { PERKS } from './tickets';
import { SERIES, trickOf } from './krazyks';
import { bondOf, BONDS, secondTrick, treatItem, WIN_FINISH, withItem } from './scenes';

describe('treats', () => {
  it('bring a Krazyk closer, one a day, and only the one that got them', () => {
    const p = Array.from({ length: 7 }, (_, i) => ({ itemId: treatItem('s1:2', `2027-01-0${i + 1}`) }));
    expect(bondOf([], 's1:2')).toMatchObject({ rank: 0, now: null, next: BONDS[0] });
    expect(bondOf([...p, p[0]!], 's1:2')).toMatchObject({ treats: 7, rank: 3 });
    expect(bondOf(p, 's1:21').treats).toBe(0);
  });
  it('a day of playing together counts as well, and the trick it teaches is a new one', () => {
    expect(bondOf([{ itemId: withItem('s1:2', '2027-01-01') }, { itemId: treatItem('s1:2', '2027-01-01') }], 's1:2').treats).toBe(2);
    for (const s of SERIES) s.krazyks.forEach((_, i) => expect(secondTrick(s.id, i)).not.toBe(trickOf(s.id, i)));
  });
  it('every ending there is by rarity is a real one', () => {
    for (const f of Object.values(WIN_FINISH)) expect(f === '' || PERKS.some((p) => p.id === f && p.kind === 'finish')).toBe(true);
  });
});
