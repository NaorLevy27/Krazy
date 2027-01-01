import { describe, expect, it } from 'vitest';
import { dailyOf, dailySeed, dealIndex } from './index';

describe('a daily after a loss', () => {
  const day = new Date(2027, 0, 1, 12);
  it('is another board of the same day, game and level', () => {
    expect(dailySeed('nonogram', 3, day)).toBe('daily:2027-01-01:nonogram:3');
    const again = dailySeed('nonogram', 3, day, 2);
    expect(dailyOf(again)).toEqual({ day: '2027-01-01', gameId: 'nonogram', difficulty: 3, attempt: 2 });
    expect(again.split(':')[3]).toBe('3');
    expect(dealIndex(3, again)).not.toBe(dealIndex(3, dailySeed('nonogram', 3, day)));
  });
  it('is not read out of other seeds', () => expect([dailyOf('stage:nonogram:4~1'), dailyOf('free:nonogram:x')]).toEqual([null, null]));
});
