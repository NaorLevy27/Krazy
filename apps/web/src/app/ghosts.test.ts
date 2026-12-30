import { expect, it } from 'vitest';
import { ghostAt, trackOf } from './ghosts';

it('a ghost is where its game was at that moment, and ends when it ended', () => {
  const g = { ms: 10_000, p: trackOf([[1_000, 0.1], [5_000, 0.2], [6_000, 0.1], [9_000, 0.8]], 10_000) };
  expect(ghostAt(g, 0)).toBe(0);
  expect(ghostAt(g, 5_000)).toBeCloseTo(0.2);
  expect(ghostAt(g, 10_000)).toBe(1);
  expect(ghostAt(g, 99_000)).toBe(1);
  // A time with no track is a steady pace.
  expect(ghostAt({ ms: 10_000, p: [[100, 100]] }, 2_500)).toBeCloseTo(0.25);
});
it('keeps few points, whatever the length of the game', () => {
  const p = trackOf(Array.from({ length: 500 }, (_, i) => [i * 100, i / 500] as const), 50_000);
  expect(p.length).toBeLessThanOrEqual(16);
  expect(p.at(-1)).toEqual([100, 100]);
});
