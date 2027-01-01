import { describe, expect, it } from 'vitest';
import { farewellOf, lateWorth, POWDER_A_TICKET, WORTH } from './farewell';

const T = Date.UTC(2027, 0, 1);
const had = (...ids: (string | [string, number])[]) => ids.map((x, i) => (typeof x === 'string' ? { itemId: x, at: T + i } : { itemId: x[0], at: T + i, coins: x[1] }));
describe('what comes back for the characters', () => {
  it('each by its rarity, the same one twice counted twice', () => {
    expect(farewellOf(had('krazyk:s1:0', 'krazyk:s1:0', 'krazyk:s2:2', 'krazyk:s3:5', 'krazyk:tour:8'))).toEqual({ n: 5, coins: 300 * 2 + 800 + 8_000 * 2, tickets: 5 * 2 + 15 + 200 });
    expect(farewellOf(had('krazyk:s1:4', 'krazyk:s1:6'))).toMatchObject({ coins: 5_000, tickets: 80 });
  });
  it('one that was given or melted is gone, and one that was got counts once', () => {
    expect(farewellOf(had('krazyk:s1:0', 'krazyk:s1:0', 'gave:s1:0:g1', 'gave:s1:0:g1'))).toMatchObject({ n: 1 });
    expect(farewellOf(had('got:s1:2:g2', 'got:s1:2:g2'))).toMatchObject({ n: 1, coins: 800 });
    expect(farewellOf(had('krazyk:s1:0', 'krazyk:s1:0', 'melt:s1:0'))).toEqual({ n: 1, coins: 300, tickets: 5 + Math.ceil(5 / POWDER_A_TICKET) });
  });
  it('a shining one is worth double, and never less than the shine cost; food and growing come back whole', () => {
    expect(farewellOf(had('krazyk:s1:4', ['shine:s1:4', 2_000]))).toMatchObject({ coins: 5_000, tickets: 80 });
    expect(farewellOf(had('krazyk:s1:0', ['shine:s1:0', 1_500]))).toMatchObject({ coins: 300 + 1_500 });
    expect(farewellOf(had('krazyk:s1:0', ['meal:s1:0:x', 120], ['grow:s1:0:1', 900]))).toMatchObject({ coins: 300 + 1_020 });
  });
  it('powder turns into tickets, what was cooked or brewed is taken off, and tricks are paid back', () => {
    expect(farewellOf(had('dust:115'), 0)).toEqual({ n: 0, coins: 0, tickets: 100 });
    expect(farewellOf(had('dust:100', 'cook:cat:60'), 75)).toEqual({ n: 0, coins: 0, tickets: 100 });
    expect(farewellOf(had('dust:40', 'brew:s1:0'))).toEqual({ n: 1, coins: 300, tickets: 5 });
    expect(farewellOf(had('perk:flip'))).toMatchObject({ tickets: 80 });
  });
  it('whoever had nothing gets nothing, and the old records are only read', () => {
    expect(farewellOf(had('wear:crown', 'claw:all:hold'))).toBeNull();
    const all = Object.freeze(had('krazyk:s1:0'));
    expect(farewellOf(all)).toEqual(farewellOf(all));
    expect(lateWorth('s1:3')).toEqual(WORTH.rare);
  });
});
