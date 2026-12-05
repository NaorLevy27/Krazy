import type { Difficulty } from '@krazy/game-sdk';
import { normalize } from '@krazy/lexicon';
import { BANK_A } from './bank-a';
import { BANK_B } from './bank-b';
import { BANK_C } from './bank-c';
import { BANK_D } from './bank-d';
import { BANK_E } from './bank-e';
import { BANK_F } from './bank-f';

/*
 * The editorial layer of the arrowword: a hand-written bank of newspaper-style clues, each
 * tagged with a difficulty tier and a subject, a quality gate every clue must pass before it
 * can reach a grid, and the mix rules a finished puzzle is held to.
 */

export type Tier = 'E' | 'M' | 'H';
export const TIERS: readonly Tier[] = ['E', 'M', 'H'];
export const TIER_NAME: Record<Tier, string> = { E: 'קל', M: 'בינוני', H: 'קשה' };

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

/** Baseline share of each tier: 40% easy, 40% medium, 20% hard (level 3). */
export const MIX: Record<Tier, number> = { E: 0.4, M: 0.4, H: 0.2 };

/** The mix follows the level the player picked: gentler below the baseline, harder above it. */
export const MIX_BY_LEVEL: Record<Difficulty, Record<Tier, number>> = {
  1: { E: 0.6, M: 0.35, H: 0.05 },
  2: { E: 0.5, M: 0.4, H: 0.1 },
  3: MIX,
  4: { E: 0.3, M: 0.4, H: 0.3 },
  5: { E: 0.2, M: 0.4, H: 0.4 },
};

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
  if (!TIERS.includes(c.tier as Tier)) out.push(`unknown tier ${c.tier}`);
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
      else clues.push({ answer: normalize(written), written, clue, tier: tier as Tier, subject: subject as Subject });
    }
  }
  return { clues, rejected };
}

let cache: Parsed | null = null;
export function editorial(): Parsed {
  return (cache ??= parseBank(BANK_A, BANK_B, BANK_C, BANK_D, BANK_E, BANK_F));
}

/** All clues for each answer. */
export function cluesByAnswer(): Map<string, Clue[]> {
  const out = new Map<string, Clue[]>();
  for (const c of editorial().clues) out.set(c.answer, [...(out.get(c.answer) ?? []), c]);
  return out;
}

/** How many clues of each tier a puzzle of n entries aims for, at a level. */
export function targetMix(n: number, level: Difficulty = 3): Record<Tier, number> {
  const mix = MIX_BY_LEVEL[level];
  const H = Math.round(n * mix.H);
  const E = Math.round(n * mix.E);
  return { E, M: n - E - H, H };
}

export function countTiers(tiers: readonly Tier[]): Record<Tier, number> {
  const out: Record<Tier, number> = { E: 0, M: 0, H: 0 };
  for (const t of tiers) out[t]++;
  return out;
}

/** Distance from the target mix: total clues that would have to change tier. */
export function mixError(tiers: readonly Tier[], level: Difficulty = 3): number {
  const want = targetMix(tiers.length, level), have = countTiers(tiers);
  return TIERS.reduce((s, t) => s + Math.abs(want[t] - have[t]), 0) / 2;
}

/**
 * Picks one clue per answer so the puzzle lands as close to the level's mix as the
 * answers allow. Answers with a single clue are fixed; the rest fill whichever tier is short.
 */
export function assignClues(options: readonly (readonly Clue[])[], pick: (n: number) => number, level: Difficulty = 3): Clue[] {
  const want = targetMix(options.length, level);
  const have: Record<Tier, number> = { E: 0, M: 0, H: 0 };
  const chosen: (Clue | undefined)[] = options.map((o) => (new Set(o.map((c) => c.tier)).size === 1 ? o[pick(o.length)] : undefined));
  for (const c of chosen) if (c) have[c.tier]++;
  // The answers with fewest choices go first, so the flexible ones are left for the end.
  const open = options.map((o, i) => i).filter((i) => !chosen[i]);
  open.sort((a, b) => options[a]!.length - options[b]!.length);
  for (const i of open) {
    const o = options[i]!;
    const tiers = [...new Set(o.map((c) => c.tier))];
    const best = tiers.sort((a, b) => want[b] - have[b] - (want[a] - have[a]))[0]!;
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
