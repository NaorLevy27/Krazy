import type { Group } from './tour';

/*
 * Sets to go after: one theme through the whole of it. Something to wear, a sign, a thing that
 * stands in the arcade, a tune, and a doll. The first four are found, or bought with coins or
 * tickets; the doll is only earned, by playing. A whole set changes how one comes into a match,
 * and opens a light for the arcade. None of it helps in a game.
 */
export interface ArcadeSet {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly color: string;
  readonly wear: readonly string[];
  /** Furniture, sign and light carry the set's own id; the song has one of its own. */
  readonly piece: string;
  readonly song: string;
  /** Whose games the doll is earned in. */
  readonly group: Group['id'];
}
export const SETS: readonly ArcadeSet[] = [
  { id: 'cosmos', name: 'חלל', icon: '🚀', color: '#5ce1e6', wear: ['astronaut', 'visor'], piece: 'rocket', song: 'orbit', group: 'logic' },
  { id: 'pirates', name: 'פיראטים', icon: '🏴‍☠️', color: '#ffb52e', wear: ['pirate', 'patch'], piece: 'chest', song: 'shanty', group: 'geography' },
  { id: 'wizards', name: 'קוסמים', icon: '🔮', color: '#b06bff', wear: ['wizard', 'wizard-robe'], piece: 'cauldron', song: 'potion', group: 'words' },
  { id: 'glow', name: 'ניאון', icon: '🪩', color: '#35e08a', wear: ['neon', 'light-up'], piece: 'mirror', song: 'glowstick', group: 'memory' },
  { id: 'lanterns', name: 'פנסים', icon: '🏮', color: '#ff5a5a', wear: ['kimono', 'flower'], piece: 'lantern', song: 'lanterns', group: 'spatial' },
  { id: 'royals', name: 'מלוכה', icon: '👑', color: '#ffd23f', wear: ['royal', 'gold-armor'], piece: 'throne', song: 'fanfare', group: 'challenges' },
];
export const setById = (id: string) => SETS.find((s) => s.id === id);
/** Solves at a middling level and up, in the games of the set, for each look of its doll. */
export const SET_DOLL_AT: readonly [number, number, number, number] = [12, 40, 100, 250];
export const SET_DOLL_LEVEL = 3;
export const SIGN_PRICE = 3_000, SONG_COINS = 3_000;

export type PartKind = 'wear' | 'sign' | 'item' | 'song' | 'doll';
export interface SetPart {
  readonly kind: PartKind;
  readonly id: string;
  /** The record that says it is owned; a doll has none. */
  readonly item: string | null;
  readonly has: boolean;
}
export interface SetState {
  readonly set: ArcadeSet;
  readonly parts: readonly SetPart[];
  readonly got: number;
  readonly whole: boolean;
}
/** `dolls`: ids of those earned. */
export function setState(set: ArcadeSet, owned: ReadonlySet<string>, dolls: ReadonlySet<string>): SetState {
  const part = (kind: PartKind, id: string, item: string): SetPart => ({ kind, id, item, has: owned.has(item) });
  const parts: readonly SetPart[] = [
    ...set.wear.map((w) => part('wear', w, `wear:${w}`)),
    part('sign', set.id, `room:sign:${set.id}`),
    part('item', set.piece, `room:item:${set.piece}`),
    part('song', set.song, `song:${set.song}`),
    { kind: 'doll', id: `set:${set.id}`, item: null, has: dolls.has(`set:${set.id}`) },
  ];
  const got = parts.filter((p) => p.has).length;
  return { set, parts, got, whole: got === parts.length };
}
