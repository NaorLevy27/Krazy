import { GUESTS, krazykAt, SERIES } from '@krazy/economy';
import { describe, expect, it } from 'vitest';
import { ENTERS, IDLES, signatures, WINS } from './signatures';

describe('the signature of every Krazyk', () => {
  const everyone = [...SERIES.flatMap((s) => s.krazyks.map((_, i) => ({ series: s.id, i }))), ...GUESTS];
  it('is there for each of them, and for nobody else', () => {
    expect([...signatures.keys()].sort()).toEqual(everyone.map((k) => `${k.series}:${k.i}`).sort());
  });
  it('is made of what the screen knows how to play', () => {
    for (const [key, s] of signatures) {
      expect(ENTERS, key).toContain(s.enter);
      expect(WINS, key).toContain(s.win);
      expect(IDLES, key).toContain(s.idle);
    }
  });
  it('is nobody else’s: neither the thing it throws nor a single sentence', () => {
    const all = [...signatures.values()], lines = all.flatMap((s) => [s.hi, s.won, s.tap]);
    expect(new Set(all.map((s) => s.bit)).size).toBe(all.length);
    expect(lines.filter((l, i) => lines.indexOf(l) !== i)).toEqual([]);
    for (const l of lines) expect(l.length, l).toBeLessThanOrEqual(40);
  });
  it('never gives away anything about a board', () => {
    for (const [key, s] of signatures) for (const l of [s.hi, s.won, s.tap]) expect(/הפתרון|התשובה/.test(l), `${krazykAt(...(key.split(':').map((x, i) => (i ? Number(x) : x)) as [string, number])).name}: ${l}`).toBe(false);
  });
});
