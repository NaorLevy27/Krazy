import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { LAND_Y, Pusher, PW } from './pusher';

/** Six goes of ten coins, each let go once the wall is as `ready` says. */
function play(ready: (wall: number, back: boolean) => boolean): number {
  const rng = createRng('pusher');
  let got = 0;
  const p = new Pusher(() => rng.next(), (d) => (got += d.bundle ? 5 : 1));
  for (let n = 0; n < 60; n++) {
    for (let i = 0, was = p.wall(); i < 400; i++) {
      p.step(1 / 60);
      const w = p.wall();
      if (ready(w, w < was)) break;
      was = w;
    }
    p.drop(30 + rng.next() * (PW - 60));
  }
  for (let i = 0; i < 250; i++) p.step(1 / 60);
  return got;
}
describe('the coin pusher', () => {
  it('rewards the right moment, and a coin on the wall is lost', () => {
    const good = play((w, back) => back && w < LAND_Y - 8), bad = play((w, back) => !back && w > LAND_Y - 1);
    expect(good).toBeGreaterThan(30);
    expect(bad).toBeLessThan(good / 4);
  }, 60_000);
});
