/*
 * The countdown to her birthday: one door a day from 12.12 to 25.12, each opening at 08:00
 * (Israel time) on a puzzle from one of Krazy's games, and the big door at midnight on 26.12,
 * when Krazy itself opens.
 *
 * Kept free of React so the tests can read it. Times are the server's (see clock.ts), so a
 * phone's clock can't open anything early.
 */

import doors from './doors.json';
import { serverNow } from './clock';

/** Israel is on winter time (UTC+2) all through the countdown. */
const IL = '+02:00';

/** The moment Krazy opens: her birthday, at midnight. */
export const BIRTHDAY = '2026-12-26';
export const OPENS_AT = Date.parse(`${BIRTHDAY}T00:00:00${IL}`);

/** Doors open, and their SMS goes out, at this hour each day (a door may set its own). */
export const DOOR_HOUR = 8;

export interface Door {
  /** 1 to 14. */
  readonly n: number;
  /** The night it opens, YYYY-MM-DD. */
  readonly date: string;
  /**
   * The puzzle. Missing on doors whose night has not come yet in the countdown build: the site
   * only receives a door on its own evening (see the countdown gate in vite.config.ts).
   */
  readonly game?: string;
  readonly seed?: string;
  readonly d?: 1 | 2 | 3 | 4 | 5;
  /** The hour it opens, Israel time, when not DOOR_HOUR (the first door opens in the morning). */
  readonly hour?: number;
  /** A second, bonus puzzle behind the same door (Naor's request for door 8). */
  readonly bonus?: Puzzle;
}

/** One puzzle: a game, its seed and its level. */
export interface Puzzle {
  readonly game: string;
  readonly seed: string;
  readonly d: 1 | 2 | 3 | 4 | 5;
}

interface DoorData {
  readonly date: string;
  readonly game?: string;
  readonly seed?: string;
  readonly d?: 1 | 2 | 3 | 4 | 5;
  readonly hour?: number;
  readonly bonus?: Puzzle;
}

/**
 * One door a night, 12.12 to 25.12. Easy and quick first, then longer and harder; the
 * crossword, her favourite, last.
 */
export const DOORS: readonly Door[] = (doors as readonly DoorData[]).map((d, i) => ({ ...d, n: i + 1 }));

/** When a door opens, in ms. */
export const hourOf = (door: Door) => door.hour ?? DOOR_HOUR;
export const opensAt = (door: Door) => Date.parse(`${door.date}T${String(hourOf(door)).padStart(2, '0')}:00:00${IL}`);

export const isOpen = (door: Door, now = serverNow()) => now >= opensAt(door);

/** The doors open by now. */
export const openDoors = (now = serverNow()) => DOORS.filter((d) => isOpen(d, now));

/** The next door to open, or undefined once all are open. */
export const nextDoor = (now = serverNow()) => DOORS.find((d) => !isOpen(d, now));

/** Krazy stays closed until her birthday. */
export const giftOpen = (now = serverNow()) => now >= OPENS_AT;

/** The puzzles behind a door: its own, then its bonus if it has one. */
export function puzzlesOf(door: Door): Puzzle[] {
  const out: Puzzle[] = [];
  if (door.game !== undefined && door.seed !== undefined && door.d !== undefined) out.push({ game: door.game, seed: door.seed, d: door.d });
  if (door.bonus) out.push(door.bonus);
  return out;
}

/** The door whose puzzle (or bonus puzzle) this is, if it is one and it is open. */
export function doorFor(game: string, seed: string | null, d: number, now = serverNow()): Door | undefined {
  return DOORS.find((x) => isOpen(x, now) && puzzlesOf(x).some((p) => p.game === game && p.seed === seed && p.d === d));
}

/** Time left until a moment, split for the clock. */
export function timeLeft(to: number, now = serverNow()) {
  const ms = Math.max(0, to - now);
  const s = Math.floor(ms / 1000);
  return { days: Math.floor(s / 86_400), hours: Math.floor((s % 86_400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60, done: ms === 0 };
}
