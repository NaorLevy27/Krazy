import { describe, expect, it } from 'vitest';
import { recordAt, recordsOf, recordText, topRecord } from './records';

const r = (gameId: string, difficulty: number, timeMs: number, x: object = {}) => ({ gameId, difficulty, result: { solved: true, timeMs, moves: 1, mistakes: 0, hintsUsed: 0, ...x } });
describe('records', () => {
  it('the best at each level, and the hardest one to show', () => {
    const all = recordsOf([r('zip', 2, 50_000), r('zip', 2, 40_000), r('zip', 4, 90_000)]);
    expect(recordAt(all, 'zip', 2)!.ms).toBe(40_000);
    expect(topRecord(all, 'zip')!.d).toBe(4);
    expect(recordAt(all, 'zip', 3)).toBeNull();
  });
  it('a hint, a loss or an unknown game is no record', () => {
    expect(recordsOf([r('zip', 2, 5_000, { hintsUsed: 1 }), r('zip', 2, 5_000, { solved: false }), r('nothing', 2, 5_000)]).size).toBe(0);
  });
  it('where attempts count, fewer wins over faster', () => {
    const top = topRecord(recordsOf([r('wordle', 3, 20_000, { attempts: 5 }), r('wordle', 3, 80_000, { attempts: 2 })]), 'wordle')!;
    expect(recordText(top.result)).toBe('2 ניסיונות');
    expect(top.ms).toBe(20_000);
  });
});
