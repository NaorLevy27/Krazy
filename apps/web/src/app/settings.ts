import { useSyncExternalStore } from 'react';
import { PLAYER_NAME } from './personal';

/*
 * Her settings, kept on this device: what to call her, and light or dark. The theme is applied
 * to <html data-theme>, so every screen and game picks it up from the tokens.
 */

export type ThemeChoice = 'light' | 'dark' | 'system';
/** How the town speaks to her (or him): feminine or masculine forms. */
export type Gender = 'f' | 'm';

/** Low, usual, high. Off is a switch of its own. */
export type Level = 1 | 2 | 3;

export interface Settings {
  readonly name: string;
  readonly theme: ThemeChoice;
  /** Day and month only, "MM-DD", or empty. */
  readonly birthday: string;
  readonly gender: Gender;
  /** The colour set in use (bought with stars; 'rose' is the original). */
  readonly palette: string;
  /** The first-run welcome has been answered (or skipped). */
  readonly welcomed: boolean;
  /** Sound effects (arcade, taps). */
  readonly sound: boolean;
  /** How loud: the effects, and the tune in the background. */
  readonly soundLevel: Level;
  readonly musicLevel: Level;
  /** The tune that was picked; none until then. */
  readonly song: string;
  /** Music and effects are both held, from the button at home or in a game. */
  readonly muted: boolean;
  /** A short buzz on a mistake and on a solve, where the device can. */
  readonly haptics: boolean;
  readonly hapticLevel: Level;
  /** Bigger text across the app. */
  readonly textSize: 'normal' | 'large' | 'xlarge';
  /** Stronger ink for secondary text and lines. */
  readonly contrast: 'normal' | 'high';
  /** Motion: follow the device, or keep it to a minimum. */
  readonly motion: 'system' | 'reduce';
  /** Typing in the word games: the app's own keys, or the phone's keyboard. */
  readonly keyboard: 'app' | 'device';
  /** The crossword checks a word once it is full, or every letter as it is written. */
  readonly check?: 'word' | 'letter';
  /** The level picked for the day's games; by progress when unset. */
  readonly dailyLevel?: 2 | 3;
  /** Prizes from the arcade's counter in use: how a win ends, how things sound, what the companion does. */
  readonly finish: string;
  readonly sounds: string;
  readonly trick: string;
  /** The view behind a board, bought in the shop. */
  readonly scene: string;
  /** The companion in a game: as it is, small, or not there. */
  readonly pal: 'full' | 'small' | 'off';
  /** Whose ghost to race in every game: nobody's (empty), one's own ('me'), or a friend's id. */
  readonly ghost: string;
}

const KEY = 'krazy.settings';
const DEFAULTS: Settings = { name: PLAYER_NAME, theme: 'system', birthday: '', gender: 'f', palette: 'rose', welcomed: false, sound: true, soundLevel: 2, musicLevel: 2, song: '', muted: false, haptics: true, hapticLevel: 2, textSize: 'normal', contrast: 'normal', motion: 'system', keyboard: 'app', finish: '', sounds: '', trick: '', scene: '', pal: 'full', ghost: '' };

/** Settings with no default of their own, and what each may be. */
const UNSET: Readonly<Record<string, readonly unknown[]>> = { check: ['word', 'letter'], dailyLevel: [2, 3] };

function read(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown> | null;
    // Only fields of the right kind: a damaged value falls back to its default.
    const good = Object.entries(saved ?? {}).filter(([k, v]) => (k in DEFAULTS ? typeof v === typeof DEFAULTS[k as keyof Settings] : UNSET[k]?.includes(v)));
    return { ...DEFAULTS, ...(Object.fromEntries(good) as Partial<Settings>) };
  } catch {
    return DEFAULTS;
  }
}

let current = read();
const listeners = new Set<() => void>();

const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

/** Sets data-theme on the page from the choice (and the device, for "system"). */
export function applyTheme(choice: ThemeChoice = current.theme): void {
  const dark = choice === 'dark' || (choice === 'system' && !!media?.matches);
  // Pixel Arcade is a night-time look: its light choice is a brighter evening, not a white page.
  document.documentElement.dataset.skin = 'pixel';
  document.documentElement.dataset.theme = 'dark';
  document.documentElement.dataset.tone = dark ? 'dark' : 'light';
  document.documentElement.dataset.palette = current.palette || 'rose';
  document.documentElement.dataset.text = current.textSize ?? 'normal';
  document.documentElement.dataset.contrast = current.contrast ?? 'normal';
  document.documentElement.dataset.motion = current.motion ?? 'system';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b0726' : '#1b1250');
}

media?.addEventListener('change', () => current.theme === 'system' && applyTheme());

export function updateSettings(patch: Partial<Settings>): void {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage may be off; settings last this visit.
  }
  applyTheme();
  listeners.forEach((l) => l());
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
export const monthDay = (d = new Date()) => `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Today is her birthday (29 February counts on the 28th in other years). */
export function isBirthday(birthday = current.birthday, d = new Date()): boolean {
  if (!birthday) return false;
  if (birthday === monthDay(d)) return true;
  const leap = new Date(d.getFullYear(), 1, 29).getMonth() === 1;
  return birthday === '02-29' && !leap && monthDay(d) === '02-28';
}

/**
 * Picks the form for the player in text written as "[feminine|masculine]":
 * "[בואי|בוא] לאסוף" becomes "בואי לאסוף" or "בוא לאסוף".
 */
export function gx(text: string, gender: Gender = current.gender): string {
  return text.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, f: string, m: string) => (gender === 'm' ? m : f));
}

/** The name to call her by, or empty. */
export const playerName = () => current.name.trim();

/** As long as the chosen strength asks; the pauses between stay as they are. */
export function stronger(pattern: number | readonly number[]): number | number[] {
  const by = [0, 0.5, 1, 1.8][current.hapticLevel] ?? 1, one = (n: number) => Math.round(n * by);
  return typeof pattern === 'number' ? one(pattern) : pattern.map((n, i) => (i % 2 ? n : one(n)));
}
export const hapticsOn = () => current.haptics !== false;
/** A short vibration, if she allows it and the device can. */
export function buzz(pattern: number | number[]): void {
  if (current.haptics === false) return;
  try {
    navigator.vibrate?.(stronger(pattern));
  } catch {
    // Not every browser has it.
  }
}

/** A full "MM-DD": both parts picked. */
export const fullBirthday = (v: string) => (/^\d\d-\d\d$/.test(v) ? v : '');
