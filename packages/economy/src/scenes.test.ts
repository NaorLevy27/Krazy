import { describe, expect, it } from 'vitest';
import { PERKS } from './tickets';
import { SERIES, trickOf } from './krazyks';
import { favourite, growItem, mealItem, pointsOf, SNACKS, doesAsMuchAs, palGift, bondOf, BONDS, secondTrick, treatItem, WIN_FINISH, withItem } from './scenes';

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
  it('a rarer one does all that the others do, and brings something small on some days', () => {
    expect([0, 2, 4, 5, 7].map((i) => doesAsMuchAs(i, 'epic'))).toEqual([false, false, true, true, true]);
    const days = Array.from({ length: 200 }, (_, i) => palGift(`d${i}`, 's1:4')), got = days.filter((g) => g !== null);
    expect(got.length).toBeGreaterThan(50);
    expect(got.length).toBeLessThan(110);
    expect(Math.max(...got.map((g) => g.coins))).toBeLessThanOrEqual(250);
    expect(palGift('d1', 's1:4')).toEqual(palGift('d1', 's1:4'));
  });
  it('every ending there is by rarity is a real one', () => {
    for (const f of Object.values(WIN_FINISH)) expect(f === '' || PERKS.some((p) => p.id === f && p.kind === 'finish')).toBe(true);
  });
});

describe('what the garden left', () => {
  it('food counts, its favourite twice, and coins make up what is missing', () => {
    const key = 's1:2', like = favourite(key), other = SNACKS.find((s) => s.id !== like)!.id, day = '2027-01-01';
    expect(bondOf([{ itemId: mealItem(key, day, 0, other) }, { itemId: mealItem(key, day, 1, like) }], key).treats).toBe(3);
    // The same step bought on two phones is one step.
    expect(bondOf([{ itemId: growItem(key, 1, 3) }, { itemId: growItem(key, 1, 2) }], key).treats).toBe(3);
    expect(pointsOf([{ itemId: withItem(key, day), at: 5 }, { itemId: withItem(key, 'b'), at: 50 }], 20).get(key)).toBe(1);
    expect(new Set(SERIES.flatMap((s) => s.krazyks.map((_, i) => favourite(`${s.id}:${i}`)))).size).toBe(4);
  });
});
