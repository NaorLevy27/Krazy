import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { registry } from '../app/games';
import { DOORS, doorFor, giftOpen, isOpen, nextDoor, OPENS_AT, opensAt, timeLeft } from './plan';
import { headline } from './headline';

const at = (iso: string) => Date.parse(iso);

describe('the birthday countdown', () => {
  it('has a door for every night from 12.12 to 25.12, and the gift at midnight on 26.12', () => {
    expect(DOORS.map((d) => d.date)).toEqual(Array.from({ length: 14 }, (_, i) => `2026-12-${String(12 + i).padStart(2, '0')}`));
    expect(new Set(DOORS.map((d) => d.seed)).size).toBe(14);
    expect(new Set(DOORS.map((d) => d.game)).size).toBe(14);
    expect(OPENS_AT).toBe(at('2026-12-25T22:00:00Z'));
  });

  it('opens each door at 23:00 Israel time, not a minute before', () => {
    const first = DOORS[0]!;
    expect(opensAt(first)).toBe(at('2026-12-12T21:00:00Z'));
    expect(isOpen(first, at('2026-12-12T20:59:59Z'))).toBe(false);
    expect(isOpen(first, at('2026-12-12T21:00:00Z'))).toBe(true);
    expect(nextDoor(at('2026-12-13T12:00:00Z'))?.n).toBe(2);
    expect(nextDoor(at('2026-12-25T21:00:00Z'))).toBeUndefined();
  });

  it("lets only an open door's own puzzle through", () => {
    const d = DOORS[2]!;
    const after = opensAt(d) + 1;
    expect(doorFor(d.game, d.seed, d.d, after)).toBe(d);
    expect(doorFor(d.game, d.seed, d.d, opensAt(d) - 1)).toBeUndefined();
    expect(doorFor(d.game, 'another-seed', d.d, after)).toBeUndefined();
    expect(doorFor(d.game, d.seed, d.d === 5 ? 4 : d.d + 1, after)).toBeUndefined();
    expect(doorFor('crossword', d.seed, d.d, after)).toBeUndefined();
  });

  it('keeps Krazy closed until midnight on her birthday', () => {
    expect(giftOpen(at('2026-12-25T21:59:59Z'))).toBe(false);
    expect(giftOpen(at('2026-12-25T22:00:00Z'))).toBe(true);
    expect(timeLeft(OPENS_AT, at('2026-12-24T21:30:00Z'))).toMatchObject({ days: 1, hours: 0, minutes: 30, seconds: 0 });
  });

  it('gets warmer as the day gets closer', () => {
    const lines = [13, 7, 3, 1, 0].map((days) => headline(days, at('2026-12-12T12:00:00Z')));
    expect(new Set(lines).size).toBe(5);
    expect(headline(0, OPENS_AT)).toContain('הגיע');
  });

  it('every door is a real game that makes its puzzle', () => {
    for (const d of DOORS) {
      expect(registry.has(d.game), d.game).toBe(true);
      const p = registry.get(d.game).generate(createRng(d.seed), d.d);
      expect(p, d.game).toBeTruthy();
    }
  }, 60_000);
});
