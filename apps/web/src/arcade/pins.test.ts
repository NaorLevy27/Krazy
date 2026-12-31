import { BALLS, POCKETS } from '@krazy/economy';
import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { BOARD, Pins } from './pins';

const play = (force: number, wait: (p: Pins) => boolean = () => true, balls = 300) => {
  const rng = createRng('pins');
  let got = 0, fell = 0;
  const xs: number[] = [];
  const p = new Pins(POCKETS, (e, x, n) => e === 'in' && ((got += n), fell++, xs.push(x)), () => rng.next());
  for (let i = 0; i < balls; i++) {
    for (let t = 0; t < 800 && !wait(p); t++) p.step(1 / 60);
    p.shoot(force);
    for (let t = 0; t < 40; t++) p.step(1 / 60);
  }
  for (let t = 0; t < 900; t++) p.step(1 / 60);
  return { each: got / balls, fell, x: xs.reduce((a, b) => a + b, 0) / xs.length };
};
describe('the pins', () => {
  it('every ball comes down, and force says where', () => {
    const weak = play(0.05), strong = play(0.95);
    expect(weak.fell).toBe(300);
    expect(strong.fell).toBe(300);
    expect(weak.x - strong.x).toBeGreaterThan(BOARD * 0.2);
  });
  it('a go is worth about three hundred coins without aiming, and more with the right moment', () => {
    const any = Math.max(...[0.2, 0.5, 0.8].map((f) => play(f).each)), timed = Math.max(...[0.3, 0.5, 0.7].flatMap((f) => [0.2, 0.4, 0.6, 0.8].map((s) => play(f, (p) => Math.abs((p.time * 1.15) % (Math.PI * 2) - s * Math.PI * 2) < 0.08, 120).each)));
    expect(any * BALLS).toBeGreaterThan(87);
    expect(timed).toBeGreaterThan(any * 1.12);
    expect(timed * BALLS).toBeLessThan(375);
  }, 60_000);
});
