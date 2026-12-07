import type { Difficulty } from '@krazy/game-sdk';
import { normalize } from '@krazy/lexicon';
import { BANK_A } from './bank-a';
import { BANK_B } from './bank-b';
import { BANK_C } from './bank-c';
import { BANK_D } from './bank-d';
import { BANK_E } from './bank-e';
import { BANK_F } from './bank-f';
import { BANK_G } from './bank-g';

/*
 * The editorial layer of the arrowword: a hand-written bank of newspaper-style clues, each
 * rated for difficulty from 1 to 5 and tagged with a subject, a quality gate every clue must
 * pass before it can reach a grid, and the mix rules a finished puzzle is held to.
 *
 * The ratings:
 *   1  the first meaning, said plainly: "עיר הכרמל".
 *   2  common knowledge, or a well-known nickname: "עיר המקובלים".
 *   3  needs real knowledge, or a meaning that is not the first one: "עיר ריב״ז".
 *   4  a rare or old meaning, a synonym from the Bible, Aramaic or poetry, a fact few know.
 *   5  a clue that leads the wrong way first: a double meaning or a two-step thought.
 */

/** Difficulty of one clue, 1 (very easy) to 5 (very hard). */
export type Tier = 1 | 2 | 3 | 4 | 5;
export const TIERS: readonly Tier[] = [1, 2, 3, 4, 5];
export const TIER_NAME: Record<Tier, string> = { 1: 'קל מאוד', 2: 'קל', 3: 'בינוני', 4: 'קשה', 5: 'קשה מאוד' };

export const SUBJECTS = {
  il: 'ארץ ישראל',
  world: 'גאוגרפיה עולמית',
  bible: 'תנ״ך',
  jewish: 'מסורת ולוח עברי',
  hist: 'היסטוריה',
  lit: 'ספרות ושירה',
  myth: 'מיתולוגיה',
  art: 'אמנות, קולנוע ומוזיקה',
  sci: 'מדע וגוף האדם',
  nature: 'טבע, חי וצומח',
  lang: 'לשון ומילים',
  abbr: 'ראשי תיבות',
  soc: 'חברה, כלכלה ומדינה',
  sport: 'ספורט ומשחקים',
  food: 'אוכל ומשקאות',
  gen: 'ידע כללי ומקצועות',
} as const;
export type Subject = keyof typeof SUBJECTS;

export interface Clue {
  /** Normalised answer, as it sits in the grid (no final forms). */
  readonly answer: string;
  /** The answer as written, with final forms. */
  readonly written: string;
  readonly clue: string;
  readonly tier: Tier;
  readonly subject: Subject;
}

/**
 * The share of clues at each rating, by the level the player picked. Every level keeps a few
 * easy clues to get a foothold; from מאתגר up, most of the grid needs thinking.
 */
export const MIX_BY_LEVEL: Record<Difficulty, Record<Tier, number>> = {
  1: { 1: 0.55, 2: 0.35, 3: 0.1, 4: 0, 5: 0 },
  2: { 1: 0.3, 2: 0.4, 3: 0.2, 4: 0.1, 5: 0 },
  3: { 1: 0.1, 2: 0.25, 3: 0.3, 4: 0.25, 5: 0.1 },
  4: { 1: 0.05, 2: 0.15, 3: 0.25, 4: 0.35, 5: 0.2 },
  5: { 1: 0, 2: 0.1, 3: 0.2, 4: 0.4, 5: 0.3 },
};

/** The mix a level aims at (מאתגר is the baseline). */
export const MIX = MIX_BY_LEVEL[3];

/** Average rating a level aims at. */
export const meanOf = (mix: Record<Tier, number>) => TIERS.reduce((s, t) => s + t * mix[t], 0);

/** Longest clue that still reads in a grid square. */
export const MAX_CLUE = 24;

const QUESTION = /^(מה|מי|איזה|איזו|כמה|האם|למה|איך)\s/;

/** Every reason a clue may not enter a grid; empty when it passes. */
export function clueProblems(c: { written: string; clue: string; tier: string; subject: string }): string[] {
  const out: string[] = [];
  if (!/^[א-ת]{2,10}$/.test(c.written)) out.push('answer must be 2–10 Hebrew letters, no spaces or geresh');
  const clue = c.clue.trim();
  if (!clue) out.push('empty clue');
  if (clue.length > MAX_CLUE) out.push(`clue longer than ${MAX_CLUE} characters`);
  if (clue.includes('_')) out.push('fill-in-the-blank clue');
  if (clue.includes('?') || QUESTION.test(clue)) out.push('reads as a quiz question, not a definition');
  if (clue.includes('...') || clue.includes('…')) out.push('trailing ellipsis');
  if (clue !== c.clue) out.push('stray whitespace');
  if (!TIERS.includes(Number(c.tier) as Tier)) out.push(`rating must be 1 to 5, not ${c.tier}`);
  if (!(c.subject in SUBJECTS)) out.push(`unknown subject ${c.subject}`);
  const words = clue.split(/[\s,־״"׳']+/).map(normalize);
  if (words.includes(normalize(c.written))) out.push('the clue gives the answer away');
  return out;
}

interface Parsed {
  readonly clues: Clue[];
  readonly rejected: { line: string; problems: string[] }[];
}

/** Reads the banks, keeps every clue that passes the gate and reports the rest. */
export function parseBank(...banks: string[]): Parsed {
  const clues: Clue[] = [];
  const rejected: Parsed['rejected'] = [];
  const seen = new Set<string>();
  for (const bank of banks) {
    let subject = '';
    for (const raw of bank.split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('#')) {
        subject = line.slice(1).trim();
        continue;
      }
      const [written = '', clue = '', tier = '', extra] = line.split('|');
      const problems = clueProblems({ written, clue, tier, subject });
      if (extra !== undefined) problems.push('too many fields');
      const key = `${normalize(written)}|${clue}`;
      if (seen.has(key)) problems.push('duplicate clue');
      seen.add(key);
      if (problems.length) rejected.push({ line, problems });
      else clues.push({ answer: normalize(written), written, clue, tier: Number(tier) as Tier, subject: subject as Subject });
    }
  }
  return { clues, rejected };
}

let cache: Parsed | null = null;
export function editorial(): Parsed {
  return (cache ??= parseBank(BANK_A, BANK_B, BANK_C, BANK_D, BANK_E, BANK_F, BANK_G));
}

/** All clues for each answer. */
export function cluesByAnswer(): Map<string, Clue[]> {
  const out = new Map<string, Clue[]>();
  for (const c of editorial().clues) out.set(c.answer, [...(out.get(c.answer) ?? []), c]);
  return out;
}

/** How many clues of each rating a puzzle of n entries aims for, at a level (largest remainders). */
export function targetMix(n: number, level: Difficulty = 3): Record<Tier, number> {
  const mix = MIX_BY_LEVEL[level];
  const out = Object.fromEntries(TIERS.map((t) => [t, Math.floor(n * mix[t])])) as Record<Tier, number>;
  const left = n - TIERS.reduce((s, t) => s + out[t], 0);
  [...TIERS].sort((a, b) => (n * mix[b]) % 1 - (n * mix[a]) % 1).slice(0, left).forEach((t) => out[t]++);
  return out;
}

const zero = (): Record<Tier, number> => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });

export function countTiers(tiers: readonly Tier[]): Record<Tier, number> {
  const out = zero();
  for (const t of tiers) out[t]++;
  return out;
}

/**
 * Distance from the target mix: how many rating steps the clues would have to move, in all, to
 * land on it (a 4 where a 5 was wanted costs 1, a 1 where a 5 was wanted costs 4).
 */
export function mixError(tiers: readonly Tier[], level: Difficulty = 3): number {
  const want = targetMix(tiers.length, level), have = countTiers(tiers);
  let carry = 0, cost = 0;
  for (const t of TIERS) {
    carry += have[t] - want[t];
    cost += Math.abs(carry);
  }
  return cost;
}

/**
 * Picks one clue per answer so the puzzle lands as close to the level's mix as the
 * answers allow. Answers with a single clue are fixed; the rest fill whichever tier is short.
 */
export function assignClues(options: readonly (readonly Clue[])[], pick: (n: number) => number, level: Difficulty = 3): Clue[] {
  const want = targetMix(options.length, level);
  const have = zero();
  const chosen: (Clue | undefined)[] = options.map((o) => (new Set(o.map((c) => c.tier)).size === 1 ? o[pick(o.length)] : undefined));
  for (const c of chosen) if (c) have[c.tier]++;
  // The answers with fewest choices go first, so the flexible ones are left for the end.
  const open = options.map((o, i) => i).filter((i) => !chosen[i]);
  open.sort((a, b) => options[a]!.length - options[b]!.length);
  for (const i of open) {
    const o = options[i]!;
    // The rating furthest short of its target; between equals, the harder one.
    const tiers = [...new Set(o.map((c) => c.tier))];
    const best = tiers.sort((a, b) => want[b] - have[b] - (want[a] - have[a]) || b - a)[0]!;
    const of = o.filter((c) => c.tier === best);
    const c = of[pick(of.length)]!;
    chosen[i] = c;
    have[c.tier]++;
  }
  return chosen as Clue[];
}

/** Largest share any one subject may take in a puzzle. */
export const SUBJECT_CAP = 0.3;

export function subjectSpread(clues: readonly Clue[]): { top: Subject | null; share: number; count: number } {
  const counts = new Map<Subject, number>();
  for (const c of clues) counts.set(c.subject, (counts.get(c.subject) ?? 0) + 1);
  let top: Subject | null = null, n = 0;
  for (const [s, k] of counts) if (k > n) (top = s), (n = k);
  return { top, share: clues.length ? n / clues.length : 0, count: counts.size };
}
