import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { registry } from '../app/games';
import { DOORS, doorFor, giftOpen, isOpen, nextDoor, OPENS_AT, openDoors, opensAt, puzzlesOf, timeLeft } from './plan';
import { headline } from './headline';
import { offsetFrom } from './clock';

const at = (iso: string) => Date.parse(iso);

describe('the server clock', () => {
  it('takes the offset from the Date header, aimed at the middle of the round trip', () => {
    const sent = at('2026-12-12T10:00:00Z');
    expect(offsetFrom('Sat, 12 Dec 2026 12:00:00 GMT', sent, sent + 1000)).toBe(2 * 3_600_000);
    expect(offsetFrom(null, sent, sent)).toBeUndefined();
    expect(offsetFrom('nonsense', sent, sent)).toBeUndefined();
  });
});

describe('the birthday countdown', () => {
  it('has a door for every night from 12.12 to 25.12, and the gift at midnight on 26.12', () => {
    expect(DOORS.map((d) => d.date)).toEqual(Array.from({ length: 14 }, (_, i) => `2026-12-${String(12 + i).padStart(2, '0')}`));
    expect(new Set(DOORS.map((d) => d.seed)).size).toBe(14);
    expect(new Set(DOORS.map((d) => d.game)).size).toBe(14);
    expect(OPENS_AT).toBe(at('2026-12-25T22:00:00Z'));
  });

  it('opens the doors at 08:00 Israel time (the first early, at 07:00), not a minute before', () => {
    const first = DOORS[0]!;
    expect(opensAt(first)).toBe(at('2026-12-12T05:00:00Z'));
    expect(isOpen(first, at('2026-12-12T04:59:59Z'))).toBe(false);
    expect(isOpen(first, at('2026-12-12T05:00:00Z'))).toBe(true);
    const second = DOORS[1]!;
    expect(isOpen(second, at('2026-12-13T05:59:59Z'))).toBe(false);
    expect(isOpen(second, at('2026-12-13T06:00:00Z'))).toBe(true);
    expect(opensAt(DOORS[13]!)).toBe(at('2026-12-25T06:00:00Z'));
    expect(DOORS.slice(1).every((d) => d.hour === undefined)).toBe(true);
    expect(nextDoor(at('2026-12-13T05:00:00Z'))?.n).toBe(2);
    expect(nextDoor(at('2026-12-13T12:00:00Z'))?.n).toBe(3);
    expect(nextDoor(at('2026-12-25T06:00:00Z'))).toBeUndefined();
    // The daily link opens the latest open door.
    expect(openDoors(at('2026-12-12T04:59:00Z'))).toHaveLength(0);
    expect(openDoors(at('2026-12-14T09:00:00Z')).at(-1)?.n).toBe(3);
  });

  it("lets only an open door's own puzzle through", () => {
    const d = DOORS[2]!;
    const [game, seed, level] = [d.game!, d.seed!, d.d!];
    const after = opensAt(d) + 1;
    expect(doorFor(game, seed, level, after)).toBe(d);
    expect(doorFor(game, seed, level, opensAt(d) - 1)).toBeUndefined();
    expect(doorFor(game, 'another-seed', level, after)).toBeUndefined();
    expect(doorFor(game, seed, level === 5 ? 4 : level + 1, after)).toBeUndefined();
    expect(doorFor('crossword', seed, level, after)).toBeUndefined();
  });

  it('door 8 has a bonus word search, let through only once the door is open', () => {
    const d = DOORS[7]!;
    expect(d.date).toBe('2026-12-19');
    expect(d.bonus).toEqual({ game: 'word-search', seed: 'bday26-08-bonus', d: 2 });
    expect(puzzlesOf(d)).toHaveLength(2);
    expect(DOORS.filter((x) => x.bonus).map((x) => x.date)).toEqual(['2026-12-19', '2026-12-24']);
    const { game, seed, d: level } = d.bonus!;
    expect(doorFor(game, seed, level, opensAt(d) + 1)).toBe(d);
    expect(doorFor(game, seed, level, opensAt(d) - 1)).toBeUndefined();
    expect(doorFor(d.game!, d.seed!, d.d!, opensAt(d) + 1)).toBe(d);
    // Every seed, bonus ones included, is its own.
    const seeds = DOORS.flatMap(puzzlesOf).map((p) => p.seed);
    expect(new Set(seeds).size).toBe(seeds.length);
  });

  it('door 13 has a bonus trivia game, let through only once the door is open', () => {
    const d = DOORS[12]!;
    expect(d.date).toBe('2026-12-24');
    expect(d.bonus).toEqual({ game: 'trivia', seed: 'bday26-13-bonus', d: 2 });
    expect(puzzlesOf(d)).toHaveLength(2);
    const { game, seed, d: level } = d.bonus!;
    expect(doorFor(game, seed, level, opensAt(d) + 1)).toBe(d);
    expect(doorFor(game, seed, level, opensAt(d) - 1)).toBeUndefined();
  });

  it('keeps Krazy closed until midnight on her birthday', () => {
    expect(giftOpen(at('2026-12-25T21:59:59Z'))).toBe(false);
    expect(giftOpen(at('2026-12-25T22:00:00Z'))).toBe(true);
    expect(timeLeft(OPENS_AT, at('2026-12-24T21:30:00Z'))).toMatchObject({ days: 1, hours: 0, minutes: 30, seconds: 0 });
  });

  it('has a different line over the clock every day, and the birthday on the day', () => {
    const days = Array.from({ length: 14 }, (_, i) => headline(at(`2026-12-${String(12 + i).padStart(2, '0')}T12:00:00+02:00`)));
    expect(new Set(days).size).toBe(14);
    expect(headline(at('2026-12-25T23:59:00+02:00'))).toBe('מחר כבר!');
    expect(headline(OPENS_AT)).toContain('הגיע');
    expect(headline(at('2026-12-11T20:00:00+02:00'))).toBe('עוד קצת…');
  });

  it('every door is a real game that makes its puzzle', () => {
    for (const d of DOORS) {
      expect(registry.has(d.game!), d.game).toBe(true);
      const p = registry.get(d.game!).generate(createRng(d.seed!), d.d!);
      expect(p, d.game).toBeTruthy();
    }
    for (const b of DOORS.flatMap((d) => (d.bonus ? [d.bonus] : []))) {
      expect(registry.has(b.game), b.game).toBe(true);
      expect(registry.get(b.game).generate(createRng(b.seed), b.d), b.game).toBeTruthy();
    }
  }, 60_000);
});
