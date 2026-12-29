import { cleanName, findCountry } from '@krazy/geo';
import { ANIMALS, CITIES, FOODS, NAMES, PLANTS, THINGS } from '@krazy/lexicon';
import type { Difficulty } from '@krazy/game-sdk';
import { useCallback, useEffect, useRef, useState } from 'react';
import { noteTime, rpc, serverNow, useOnline, type Duel } from './account';
import { ringPhone } from './duel';

/*
 * One against one on the same board: memory in turns, ארץ עיר, and a hidden word for each other.
 * The board is the server's (kz_table): this side only shows it and sends moves.
 */
export type TableKind = 'pairs' | 'places' | 'hangman';
export interface TableGame {
  readonly kind: TableKind;
  readonly icon: string;
  readonly name: string;
  readonly line: string;
  /** What the level changes, easiest first. */
  readonly levels: readonly [string, string, string, string, string];
  readonly how: string;
}
export const TABLES: readonly TableGame[] = [
  { kind: 'pairs', icon: '🃏', name: 'זיכרון', line: 'לוח אחד, תור אחרי תור', levels: ['16 קלפים', '20 קלפים', '24 קלפים', '30 קלפים', '36 קלפים'], how: 'הופכים שני קלפים בתור. זוג שמצאת שלך, ומקבלים עוד תור. מי שאוסף יותר זוגות מנצח.' },
  { kind: 'places', icon: '🌍', name: 'ארץ עיר', line: '3 אותיות, 6 קטגוריות', levels: ['2 דקות לאות', '105 שניות לאות', '90 שניות לאות', '75 שניות לאות', 'דקה לאות'], how: 'ממלאים מילה בכל קטגוריה באות שיצאה. מי שמסיים אומר ״סטופ״, ולשני נשארות 10 שניות.' },
  { kind: 'hangman', icon: '🎈', name: 'איש תלוי', line: 'מילה סודית אחד לשני', levels: ['', '', '', '', ''], how: 'כל אחד כותב מילה סודית לשני, ואז שניכם מנחשים. מי שמגלה עם פחות טעויות מנצח.' },
];
const PREFIX = 'table-';
export const tableOf = (d: Pick<Duel, 'gameId'>): TableGame | undefined => TABLES.find((t) => PREFIX + t.kind === d.gameId);

export type Category = 'land' | 'city' | 'animal' | 'plant' | 'thing' | 'name';
export const CATEGORIES: readonly { readonly id: Category; readonly name: string }[] = [
  { id: 'land', name: 'ארץ' },
  { id: 'city', name: 'עיר' },
  { id: 'animal', name: 'חי' },
  { id: 'plant', name: 'צומח' },
  { id: 'thing', name: 'דומם' },
  { id: 'name', name: 'שם' },
];
export type Answers = Partial<Record<Category, string>>;

const LISTS: Readonly<Record<Exclude<Category, 'land'>, readonly string[]>> = { city: CITIES, animal: ANIMALS, plant: PLANTS, thing: [...THINGS, ...FOODS], name: NAMES };
const cleaned = new Map<Category, ReadonlySet<string>>();
/** Certainly right: in our own lists, so there is nothing to argue about. */
export function isKnown(c: Category, answer: string): boolean {
  if (c === 'land') return Boolean(findCountry(answer));
  if (!cleaned.has(c)) cleaned.set(c, new Set(LISTS[c].map(cleanName)));
  return cleaned.get(c)!.has(cleanName(answer));
}
export const startsWith = (answer: string | undefined, letter: string) => cleanName(answer ?? '').length > 1 && cleanName(answer!)[0] === letter;

interface Common {
  /** When this part ends, by the server's clock, in milliseconds. */
  readonly until: number;
}
export interface PairsTable extends Common {
  readonly kind: 'pairs';
  readonly n: number;
  readonly turn: string;
  readonly owners: Readonly<Record<string, string>>;
  readonly open: readonly number[];
  readonly faces: Readonly<Record<string, string>>;
  readonly last: { readonly cells: readonly [number, number]; readonly faces: readonly [string, string]; readonly hit: boolean; readonly by: string; readonly seq: number } | null;
  readonly seq: number;
}
export interface PlacesRound {
  readonly letter: string;
  readonly answers: Readonly<Record<string, Answers>>;
  readonly points: Readonly<Record<string, Readonly<Record<Category, number>>>>;
}
export interface PlacesTable extends Common {
  readonly kind: 'places';
  readonly round: number;
  readonly letter: string;
  readonly phase: 'write' | 'check' | 'between' | 'done';
  readonly mine: Answers;
  readonly theirs: Answers | null;
  readonly done: Readonly<Record<string, true>>;
  readonly ready: Readonly<Record<string, true>>;
  readonly totals: Readonly<Record<string, number>>;
  readonly log: readonly PlacesRound[];
}
export interface HangmanTable extends Common {
  readonly kind: 'hangman';
  readonly phase: 'write' | 'guess' | 'done';
  readonly wrote: { readonly me: boolean; readonly them: boolean };
  readonly given: string | null;
  readonly hint?: string | null;
  readonly guessed?: string;
  readonly word?: string;
  readonly misses?: number;
  readonly rival?: { readonly misses: number; readonly word: string };
  readonly ended: Readonly<Record<string, { readonly found: boolean }>>;
}
export type Board = PairsTable | PlacesTable | HangmanTable;
export interface TableDuel extends Duel {
  readonly table: Board | { readonly kind: TableKind; readonly until?: undefined };
}

export async function inviteToTable(friend: string, kind: TableKind, level: Difficulty): Promise<Duel> {
  const d = await rpc<Duel>('kz_table_new', { p_friend: friend, p_kind: kind, p_level: level });
  ringPhone('invite', d.id);
  return d;
}

const BEAT_MS = 800;

/** Follows a table about once a second. `move` sends one, and shows what came of it. */
export function useTable(id: string) {
  const { session } = useOnline();
  const me = session?.id ?? '';
  const [d, setD] = useState<TableDuel | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(serverNow);
  const newest = useRef('');
  const over = d ? !['invited', 'playing'].includes(d.status) : false;
  const ask = useCallback(
    async (move?: object) => {
      const r = await rpc<TableDuel>('kz_table', move ? { p_duel: id, p_move: move } : { p_duel: id });
      // Answers may cross on the way: an older one never covers a newer.
      if ((r.now ?? '') < newest.current) return r;
      newest.current = r.now ?? '';
      noteTime(r.now);
      setD(r);
      setFailed(false);
      return r;
    },
    [id],
  );
  useEffect(() => {
    if (!me || over) return;
    let alive = true;
    let timer = 0;
    const beat = () => {
      if (document.visibilityState !== 'visible') return void (timer = window.setTimeout(beat, BEAT_MS));
      void ask()
        .catch(() => alive && setFailed(true))
        .finally(() => alive && (timer = window.setTimeout(beat, BEAT_MS)));
    };
    beat();
    const clock = window.setInterval(() => setNow(serverNow()), 250);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.clearInterval(clock);
    };
  }, [me, over, ask]);
  return { d, me, failed, now, move: ask };
}
