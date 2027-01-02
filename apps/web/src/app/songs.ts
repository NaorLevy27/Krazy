import { useMemo } from 'react';
import { useWallet } from './wallet';
import { useMyRoom } from './room';

/*
 * The tunes. Each is eight bars of eight steps, written out here and played by the phone itself:
 * no file to load, also with no net. Four are open to everyone; the rest are won along the way,
 * and which ones are open is read from what was already won, so nothing about them has to be kept.
 */
export interface Song {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly line: string;
  /** Eighths a minute. */
  readonly speed: number;
  /** The lowest note, as on a piano's keys. */
  readonly root: number;
  readonly scale: readonly number[];
  /** A step of the scale for each bar, to build its chord on. */
  readonly chords: readonly number[];
  /** Eight bars: a letter is a step of the scale from the root up, a dot is a rest. */
  readonly tune: string;
  readonly lead: OscillatorType;
  readonly drums: '' | 'soft' | 'beat' | 'march';
  /** How many notes of the chord run between: none, some, all. */
  readonly run: 0 | 1 | 2;
  readonly from?: { readonly kind: 'story' | 'trail' | 'dolls' | 'counter'; readonly n: number; readonly how: string };
}
const MINOR = [0, 2, 3, 5, 7, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10];
export const SONGS: readonly Song[] = [
  { id: 'dusk', name: 'שקיעת ניאון', icon: '🌆', line: 'רך ואיטי', speed: 150, root: 57, scale: MINOR, chords: [0, 5, 2, 6, 0, 5, 3, 4], tune: 'h...e.g.h...j...i...g.e.f.......h...e.g.h...l...j...i.g.h.......', lead: 'triangle', drums: '', run: 1 },
  { id: 'rain', name: 'גשם של פיקסלים', icon: '🌧️', line: 'טיפות, ושקט ביניהן', speed: 132, root: 55, scale: MAJOR, chords: [0, 4, 5, 3, 0, 2, 3, 4], tune: '..j...l...i.....l...j...h.......j...l...n...l...j...h.i.h.......', lead: 'sine', drums: 'soft', run: 2 },
  { id: 'garden', name: 'בוקר בגינה', icon: '🌱', line: 'קליל ושמח', speed: 196, root: 60, scale: MAJOR, chords: [0, 3, 0, 4, 5, 3, 4, 0], tune: 'e.g.h.g.f.h.j...e.g.h.j.i.......j.i.h.g.f.h.j.h.g.i.b.d.h.......', lead: 'triangle', drums: 'soft', run: 1 },
  { id: 'claw', name: 'מנוף בלילה', icon: '🕹️', line: 'קצבי, של אולם', speed: 224, root: 57, scale: DORIAN, chords: [0, 0, 3, 3, 5, 5, 4, 4], tune: 'h.h.j.h.l...j...h.h.j.k.h.......k.k.j.h.f...h...g.g.i.g.e.......', lead: 'square', drums: 'beat', run: 1 },
  { id: 'corridor', name: 'מסדרון האורות', icon: '🔦', line: 'מהפרק הראשון של המסע', speed: 164, root: 53, scale: DORIAN, chords: [0, 6, 3, 0, 5, 6, 4, 0], tune: 'e.e.g.......f.g.i...h...g.......j...i.h.g...f...i.h.g.f.e.......', lead: 'square', drums: 'soft', run: 2, from: { kind: 'story', n: 1, how: 'לסיים את הפרק הראשון במסע' } },
  { id: 'longroad', name: 'הדרך הארוכה', icon: '🗺️', line: 'שיר לכת', speed: 208, root: 55, scale: MAJOR, chords: [0, 0, 3, 0, 5, 3, 4, 0], tune: 'h.hhj.h.l.l.j...h.hhk.j.h.......j.jjl.j.k.j.h...i.iik.i.h.......', lead: 'square', drums: 'march', run: 0, from: { kind: 'story', n: 3, how: 'לסיים שלושה פרקים במסע' } },
  { id: 'stars', name: 'שביל הכוכבים', icon: '✨', line: 'גבוה ומנצנץ', speed: 176, root: 62, scale: MAJOR, chords: [3, 4, 2, 5, 3, 4, 0, 0], tune: 'j.l.n.l.k.m.k...i.k.m.k.j.......j.l.n.o.n.l.k...h.j.l.j.h.......', lead: 'sine', drums: '', run: 2, from: { kind: 'trail', n: 10, how: 'להגיע לתחנה 10 בקרייזי פס' } },
  { id: 'summit', name: 'כמעט בפסגה', icon: '🏔️', line: 'עולה ועולה', speed: 216, root: 57, scale: MINOR, chords: [0, 5, 6, 2, 3, 5, 6, 0], tune: 'a.c.e.h.f.h.j...g.i.k.i.j...g...d.f.h.k.j.h.f...g.i.k.l.h.......', lead: 'square', drums: 'beat', run: 1, from: { kind: 'trail', n: 20, how: 'להגיע לתחנה 20 בקרייזי פס' } },
  { id: 'medal', name: 'ריקוד הפסלים', icon: '🏅', line: 'ואלס של מדף שלם', speed: 184, root: 60, scale: MAJOR, chords: [0, 4, 5, 2, 3, 0, 1, 4], tune: 'j..h.j..i..g.i..h..e.h..g.......h..f.h..j..h.j..k..i.k..i.......', lead: 'triangle', drums: 'soft', run: 2, from: { kind: 'dolls', n: 5, how: 'לאסוף 5 פסלים' } },
  { id: 'disco', name: 'קרייזי דיסקו', icon: '🪩', line: 'למי שהמדף שלו מלא', speed: 244, root: 57, scale: MINOR, chords: [0, 0, 5, 5, 3, 3, 6, 4], tune: 'h.jh.lj.h.jh.l..m.lj.hj.h.......k.mk.mk.j.lj.h..i.ki.gi.e...g...', lead: 'square', drums: 'beat', run: 2, from: { kind: 'dolls', n: 15, how: 'לאסוף 15 פסלים' } },
  { id: 'midnight', name: 'אוטובוס לילה', icon: '🚌', line: 'חלונות, פנסים וגשם קל', speed: 172, root: 52, scale: DORIAN, chords: [0, 3, 0, 6, 5, 3, 4, 0], tune: 'e..g..h.j...h.g.e..g..h.g.......l..j..h.k...j.h.g..h..f.e.......', lead: 'triangle', drums: 'beat', run: 1, from: { kind: 'counter', n: 1, how: 'בדלפק הפרסים' } },
  { id: 'highscore', name: 'שיא חדש', icon: '🥇', line: 'מהיר, של השלב האחרון', speed: 256, root: 60, scale: MAJOR, chords: [0, 5, 3, 4, 0, 5, 1, 4], tune: 'h.j.l.j.o.l.j...m.l.j.h.i.j.....h.j.l.j.o.n.l...m.k.i.k.j.......', lead: 'square', drums: 'beat', run: 2, from: { kind: 'counter', n: 1, how: 'בדלפק הפרסים' } },
  // More at the counter.
  { id: 'orbit', name: 'במסלול', icon: '🛰️', line: 'צף, עם הד', speed: 160, root: 57, scale: DORIAN, chords: [0, 3, 6, 4, 0, 5, 3, 4], tune: 'h...l...k.j.h...i...m...l.k.i...j...l.o.n...l...k.i.j.g.h.......', lead: 'sine', drums: 'soft', run: 2, from: { kind: 'counter', n: 1, how: 'בדלפק הפרסים' } },
  { id: 'shanty', name: 'הרוח במפרש', icon: '⚓', line: 'שיר מלחים, שניים־שלושה', speed: 232, root: 55, scale: DORIAN, chords: [0, 0, 6, 6, 0, 0, 4, 0], tune: 'e.h.hij.h.e.h.j.d.g.ghi.g.d.g.i.e.h.hij.j.l.k.j.i.h.g.f.e.h.....', lead: 'square', drums: 'march', run: 0, from: { kind: 'counter', n: 1, how: 'בדלפק הפרסים' } },
  { id: 'potion', name: 'שיקוי מבעבע', icon: '🧪', line: 'מסתורי, עם קריצה', speed: 188, root: 53, scale: MINOR, chords: [0, 5, 0, 4, 3, 5, 4, 0], tune: 'e.fee.h.g.e.b...f.gff.j.h.f.c...e.fee.l.j.h.e...i.g.f.d.e.......', lead: 'triangle', drums: 'soft', run: 2, from: { kind: 'counter', n: 1, how: 'בדלפק הפרסים' } },
  { id: 'glowstick', name: 'קו ניאון', icon: '💚', line: 'בס ואור', speed: 252, root: 52, scale: MINOR, chords: [0, 0, 0, 5, 3, 3, 6, 6], tune: 'h..h..h.j..j..h.h..h..h.l..k..j.h..h..h.j..j..l.m..l..j.i..g..e.', lead: 'square', drums: 'beat', run: 2, from: { kind: 'counter', n: 1, how: 'בדלפק הפרסים' } },
  { id: 'lanterns', name: 'נהר הפנסים', icon: '🏮', line: 'חמישה צלילים ושקט', speed: 140, root: 57, scale: [0, 2, 5, 7, 9], chords: [0, 2, 3, 1, 0, 3, 2, 0], tune: 'f...h.i.h...f...e...f.h.f.......i...k.j.i...h...f.h.e...f.......', lead: 'triangle', drums: '', run: 2, from: { kind: 'counter', n: 1, how: 'בדלפק הפרסים' } },
  { id: 'fanfare', name: 'תרועת המלך', icon: '🎺', line: 'חגיגי ורחב', speed: 212, root: 60, scale: MAJOR, chords: [0, 3, 4, 0, 5, 3, 4, 0], tune: 'h.hhh.j.l.l.j...k.kkk.i.k.k.i...l.lll.j.l.o.n...m.l.k.i.h.......', lead: 'square', drums: 'march', run: 1, from: { kind: 'counter', n: 1, how: 'בדלפק הפרסים' } },
];
/** How rare a song is, by what it takes to get it. */
export const songRarity = ({ from }: Pick<Song, 'from'>): 'common' | 'rare' | 'epic' | 'legendary' => (!from ? 'common' : from.kind === 'counter' ? 'common' : from.n >= 15 ? 'legendary' : from.kind === 'story' && from.n > 1 ? 'epic' : 'rare');
export const songById = (id: string) => SONGS.find((s) => s.id === id);
/** The key on the piano of a letter in a tune, or null for a rest. */
export function keyOf(s: Pick<Song, 'root' | 'scale'>, step: number): number {
  const n = s.scale.length;
  return s.root + 12 * Math.floor(step / n) + s.scale[step % n]!;
}
export const stepOf = (c: string | undefined): number | null => (c && c !== '.' ? c.charCodeAt(0) - 97 : null);

export interface Won {
  /** Chapters finished, the furthest station of any month's pass, dolls earned. */
  readonly story: number;
  readonly trail: number;
  readonly dolls: number;
  /** Taken at the counter. */
  readonly songs?: ReadonlySet<string>;
}
export const isOpen = (s: Song, won: Won) => !s.from || (s.from.kind === 'counter' ? won.songs?.has(s.id) === true : won[s.from.kind] >= s.from.n);
/** The furthest station taken in any month: "tour:2026-12:14". */
export const furthest = (ids: Iterable<string>): number => {
  let n = 0;
  for (const id of ids) n = Math.max(n, Number(/^tour:[\d-]+:(\d+)$/.exec(id)?.[1] ?? 0));
  return n;
};
export function useWon(): Won {
  const { story, bonusIds, purchases } = useWallet(), { dolls } = useMyRoom();
  return useMemo(() => ({ story: story.passed.filter((n) => n >= 10).length, trail: furthest(bonusIds), dolls: dolls.length, songs: new Set(purchases.flatMap((p) => (p.itemId.startsWith('song:') ? [p.itemId.slice(5)] : []))) }), [story.passed, bonusIds, dolls.length, purchases]);
}
