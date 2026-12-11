/*
 * The countdown to her birthday: one door a night from 12.12 to 25.12, each opening at 23:00
 * (Israel time) on a puzzle from one of Krazy's games, and the big door at midnight on 26.12,
 * when Krazy itself opens.
 *
 * Kept free of React and the browser so the SMS sender (scripts/countdown-sms.mjs) and the
 * tests can read the same plan.
 */

/** Israel is on winter time (UTC+2) all through the countdown. */
const IL = '+02:00';

/** The moment Krazy opens: her birthday, at midnight. */
export const BIRTHDAY = '2026-12-26';
export const OPENS_AT = Date.parse(`${BIRTHDAY}T00:00:00${IL}`);

/** Doors open, and their SMS goes out, at this hour each night. */
export const DOOR_HOUR = 23;

export interface Door {
  /** 1 to 14. */
  readonly n: number;
  /** The night it opens, YYYY-MM-DD. */
  readonly date: string;
  readonly game: string;
  readonly seed: string;
  readonly d: 1 | 2 | 3 | 4 | 5;
}

/** Easy and quick first, then longer and harder; the crossword, her favourite, last. */
const LINEUP: readonly [game: string, d: 1 | 2 | 3 | 4 | 5][] = [
  ['wordle', 2],
  ['zip', 2],
  ['sudoku', 2],
  ['water-sort', 2],
  ['connections', 3],
  ['nonogram', 2],
  ['worldle', 3],
  ['word-ladder', 3],
  ['flow', 3],
  ['nachshir', 3],
  ['magic-square', 3],
  ['travle', 3],
  ['escape-room', 3],
  ['crossword', 3],
];

const FIRST = Date.parse(`2026-12-12T12:00:00Z`);
const dateOf = (i: number) => new Date(FIRST + i * 86_400_000).toISOString().slice(0, 10);

export const DOORS: readonly Door[] = LINEUP.map(([game, d], i) => ({
  n: i + 1,
  date: dateOf(i),
  game,
  seed: `bday26-${String(i + 1).padStart(2, '0')}`,
  d,
}));

/** When a door opens, in ms. */
export const opensAt = (door: Door) => Date.parse(`${door.date}T${DOOR_HOUR}:00:00${IL}`);

export const isOpen = (door: Door, now = Date.now()) => now >= opensAt(door);

/** The doors open by now. */
export const openDoors = (now = Date.now()) => DOORS.filter((d) => isOpen(d, now));

/** The next door to open, or undefined once all are open. */
export const nextDoor = (now = Date.now()) => DOORS.find((d) => !isOpen(d, now));

/** Krazy stays closed until her birthday. */
export const giftOpen = (now = Date.now()) => now >= OPENS_AT;

/** The door whose puzzle this is, if it is one and it is open. */
export function doorFor(game: string, seed: string | null, d: number, now = Date.now()): Door | undefined {
  return DOORS.find((x) => x.game === game && x.seed === seed && x.d === d && isOpen(x, now));
}

/** Time left until a moment, split for the clock. */
export function timeLeft(to: number, now = Date.now()) {
  const ms = Math.max(0, to - now);
  const s = Math.floor(ms / 1000);
  return { days: Math.floor(s / 86_400), hours: Math.floor((s % 86_400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60, done: ms === 0 };
}
