import type { Difficulty } from '@krazy/game-sdk';
import { normalize } from '@krazy/lexicon';
import { BANK_A } from './bank-a';
import { BANK_B } from './bank-b';
import { BANK_C } from './bank-c';
import { BANK_D } from './bank-d';
import { BANK_E } from './bank-e';
import { BANK_F } from './bank-f';
import { BANK_G } from './bank-g';
import { BANK_H } from './bank-h';
import { modernBank } from './bank-modern';
import { CHECKED } from './checked';
import { CURATED } from './curated';
import { defines } from './dropped';
import { BETTER } from './better';
import { MORE } from './more';

export { HEAVY } from './more';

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
  /** What kind of clue this is; 'legacy' for lines written before kinds were recorded. */
  readonly kind: ClueKind;
  /** How far the clue was checked; see STATUSES. */
  readonly status: ClueStatus;
  /** Where its fact was checked, e.g. "wd:Q36456", "wikt:סנהדרין", "tanakh:שמות טו ו". */
  readonly source?: string;
  /** Why it has its rating; required from rating 4 up. */
  readonly reason?: string;
  /** For an answer of two words: the letter counts of each word, e.g. [3, 5] for "דון קישוט". */
  readonly parts?: readonly number[];
}

/** Kinds of clue: a plain definition, a synonym, a fact, a second meaning, an abbreviation, wordplay, gematria. */
export const KINDS = ['def', 'syn', 'fact', 'double', 'abbr', 'play', 'gem', 'legacy'] as const;
export type ClueKind = (typeof KINDS)[number];

/**
 * How far a clue was checked:
 *   verified    its fact was found in the source it names
 *   editorial   a definition or wordplay, checked by reading (no outside fact in it)
 *   legacy      written before checks were recorded; still allowed, being reviewed
 * An unverified clue does not enter the bank.
 */
export const STATUSES = ['verified', 'editorial', 'legacy'] as const;
export type ClueStatus = (typeof STATUSES)[number];

/** Words that claim a record ("the highest", "the only"): a clue with one needs a source. */
const SUPERLATIVE = /^(ה|וה)(גבוה|גדול|ארוך|ראשון|ראשונה|יחיד|יחידה|עמוק|עמוקה|קטן|קטנה|נמוך|נמוכה|עתיק|עתיקה|חם|חמה|קר|קרה|נפוץ|נפוצה|גבוהה|גדולה|ארוכה|אחרון|אחרונה)$|^ביותר$/;

/**
 * The share of clues at each rating, by the level the player picked. Every level keeps a few
 * easy clues to get a foothold; from מאתגר up, most of the grid needs thinking. No level asks for
 * a 5 any more: a clue that sets out to mislead was hard to like, and hard to be sure of.
 */
export const MIX_BY_LEVEL: Record<Difficulty, Record<Tier, number>> = {
  1: { 1: 0.7, 2: 0.3, 3: 0, 4: 0, 5: 0 },
  2: { 1: 0.35, 2: 0.45, 3: 0.2, 4: 0, 5: 0 },
  3: { 1: 0.2, 2: 0.35, 3: 0.35, 4: 0.1, 5: 0 },
  4: { 1: 0.05, 2: 0.25, 3: 0.45, 4: 0.25, 5: 0 },
  5: { 1: 0, 2: 0.15, 3: 0.45, 4: 0.4, 5: 0 },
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
  // One word, or two words with a single space ("דון קישוט"): 2 to 10 letters in all.
  if (!/^[א-ת]+( [א-ת]+)?$/.test(c.written) || !/^[א-ת]{2,10}$/.test(c.written.replace(' ', ''))) out.push('answer must be 2–10 Hebrew letters, one word or two, no geresh');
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
  if (c.written.split(' ').some((w) => words.includes(normalize(w)))) out.push('the clue gives the answer away');
  return out;
}

/**
 * The stricter checks for a clue written with its kind, status and source recorded (the new
 * format). Lines in the old three-field format are reported by these in the tests, not rejected.
 */
export function contentProblems(c: { clue: string; tier: number; kind: string; status: string; source?: string; reason?: string }): string[] {
  const out: string[] = [];
  if (!(KINDS as readonly string[]).includes(c.kind) || c.kind === 'legacy') out.push(`unknown kind ${c.kind}`);
  if (!(STATUSES as readonly string[]).includes(c.status) || c.status === 'legacy') out.push(`status must be verified or editorial, not ${c.status}`);
  if (c.kind === 'fact' && c.status !== 'verified') out.push('a fact must be verified');
  if (c.status === 'verified' && !c.source) out.push('verified without a source');
  if (c.clue.split(/[\s,]+/).some((w) => SUPERLATIVE.test(w)) && !c.source) out.push('a record claim ("the highest") needs a source');
  if (c.tier >= 4 && !c.reason) out.push('rating 4 or 5 needs a reason');
  if (c.tier === 5 && (c.kind === 'gem' || /, או /.test(c.clue))) out.push('rating 5 must rest on knowledge, not a trick alone');
  return out;
}

interface Parsed {
  readonly clues: Clue[];
  readonly rejected: { line: string; problems: string[] }[];
}

/** Clues that also fit another word of the same length, give the answer away or read wrong: retired. */
const RETIRED = new Set([
  'מתגורר',
  'בן נח',
  'חיית פרא, בישעיהו',
  'מילת תנאי',
  'סיומת בשמות נביאים',
  'עני מרוד',
  'דל ואביון',
  'עני, בספר משלי',
  'קבצן',
  'מידת נפח עתיקה',
  'מילת חיבור',
  'הסתובב',
  'זז',
  'נודד',
  'רזה',
  'כך',
  'בן יפת',
  'ספירה בקבלה',
  'חודש לועזי',
  'איש דת נוצרי',
  'עוף לילה',
  'סופה טרופית',
  'עוף ביצות',
  'אסף',
  'מספר עגול',
  'יגון',
  'בניין סביל',
  'כדורגלן ברזילאי',
  'כלי עם קשת',
  'סימן פיסוק',
  'כיסאי אוסטרלי',
  'בהמה מקרינה',
  'התואר של בין הקומיקאי',
  'כסף של ארכיפלג',
  'מטבע אוסקה',
  'מת, בפרסית',
  'אמת',
  'מטה חבר העמים',
  'סימן על המצח, ביחזקאל',
  'כפול',
  'סלסלה',
  'אדים',
  'סבא',
  'מכשיר מדידה',
  'עבה',
  'שומני',
  'משכורת',
  'הקדים',
  'מתחת',
  'מודד חום',
  'מכשיר חישוב',
  'פסל קטן',
  'עובד בספרייה',
  'צוק',
  'אריה',
  'לילה',
  'נועל דלת',
  'צד דגים',
  'מצרצר בלילה',
  'משקה לימון',
]);

/** Reads the banks, keeps every clue that passes the gate and reports the rest. */
export function parseBank(...banks: string[]): Parsed {
  const clues: Clue[] = [];
  const rejected: Parsed['rejected'] = [];
  const seen = new Set<string>();
  for (const [at, bank] of banks.entries()) {
    const before = at ? new Set(seen) : null;
    let subject = '';
    for (const raw of bank.split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('#')) {
        subject = line.slice(1).trim();
        continue;
      }
      // answer|clue|rating, optionally followed by |kind|status|source|reason.
      const fields = line.split('|');
      const [written = '', clue = '', tier = '', kind, status, source, reason] = fields;
      const problems = clueProblems({ written, clue, tier, subject });
      if (fields.length > 7) problems.push('too many fields');
      const rich = fields.length > 3;
      if (rich) problems.push(...contentProblems({ clue, tier: Number(tier), kind: kind ?? '', status: status ?? '', source: source || undefined, reason: reason || undefined }));
      const answer = normalize(written.replace(' ', ''));
      const key = `${answer}|${clue}`;
      if (RETIRED.has(clue)) continue;
      // The same clue again in a later bank is only a repeat; twice in one bank is a slip.
      if (before?.has(key)) continue;
      if (seen.has(key)) problems.push('duplicate clue');
      seen.add(key);
      if (problems.length) rejected.push({ line, problems });
      else
        clues.push({
          answer,
          written,
          clue,
          tier: Number(tier) as Tier,
          subject: subject as Subject,
          kind: rich ? (kind as ClueKind) : 'legacy',
          status: rich ? (status as ClueStatus) : 'legacy',
          ...(rich && source ? { source } : {}),
          ...(rich && reason ? { reason } : {}),
          ...(written.includes(' ') ? { parts: written.split(' ').map((w) => w.length) } : {}),
        });
    }
  }
  return { clues, rejected };
}

let cache: Parsed | null = null;
export function editorial(): Parsed {
  return (cache ??= parseBank(BANK_A, BANK_B, BANK_C, BANK_D, BANK_E, BANK_F, BANK_G, BANK_H, ...CHECKED, modernBank()));
}

/** Names that are also plain words: a new clue for one is about the word. */
const EVERYDAY_TOO = new Set(['מיינ', 'אלפימ', 'יבשת', 'מושב', 'שפלה', 'גליל', 'נחל']);
/** The curated clues, each with what the older banks knew of it (its subject and source). */
export function curated(): Map<string, Clue[]> {
  const old = new Map<string, Clue[]>(), out = new Map<string, Clue[]>();
  for (const c of editorial().clues) old.set(c.answer, [...(old.get(c.answer) ?? []), c]);
  for (const line of CURATED.trim().split('\n')) {
    const [written = '', ...rest] = line.split('|'), answer = normalize(written.replace(' ', '')), known = old.get(answer) ?? [];
    // One old line from the Bible doesn't make a plain new clue a religious one.
    const subject = EVERYDAY_TOO.has(answer) ? 'lang' : ((known.find((c) => !isReligious(c)) ?? known[0])?.subject ?? 'lang');
    const clues = Array.from({ length: rest.length / 2 }, (_, i): Clue => {
      const clue = rest[2 * i]!, tier = Number(rest[2 * i + 1]) as Tier, same = known.find((c) => c.clue === clue);
      return same
        ? { ...same, tier }
        : { answer, written, clue, tier, subject, kind: 'def', status: 'editorial', ...(written.includes(' ') ? { parts: written.split(' ').map((w) => w.length) } : {}) };
    });
    out.set(answer, clues);
  }
  return out;
}

let index: Map<string, Clue[]> | null = null;
/** All clues for each answer: the curated ones where there are any. */
export function cluesByAnswer(): Map<string, Clue[]> {
  if (index) return index;
  const out = new Map<string, Clue[]>();
  for (const c of editorial().clues) out.set(c.answer, [...(out.get(c.answer) ?? []), c]);
  for (const [answer, clues] of curated()) out.set(answer, clues);
  for (const line of `${MORE.trim()}\n${BETTER.trim()}`.split('\n')) {
    const [written = '', ...rest] = line.split('|'), answer = normalize(written.replace(' ', '')), have = out.get(answer) ?? [], subject = (have.find((c) => !isReligious(c)) ?? have[0])?.subject ?? 'lang';
    const more = Array.from({ length: rest.length / 2 }, (_, i): Clue => ({ answer, written, clue: rest[2 * i]!, tier: Number(rest[2 * i + 1]) as Tier, subject, kind: 'def', status: 'editorial', ...(written.includes(' ') ? { parts: written.split(' ').map((w) => w.length) } : {}) }));
    out.set(answer, [...have, ...more.filter((c) => !have.some((x) => x.clue === c.clue))]);
  }
  // Only what defines its answer is left. A word no board uses may have nothing better than it had.
  for (const [answer, clues] of out) {
    const good = clues.filter((c) => defines(c.written, c.clue));
    if (good.length) out.set(answer, good);
  }
  return (index = out);
}

/*
 * Whole words only, after an opening ו, ה, ש, ב, ל, כ or מ: "רות" is not in "פירות", nor "אור" in "אורות".
 * Words that are also everyday ones ("דברים", "במדבר", "שמות") count only as a book: "בספר ויקרא", "בבמדבר".
 */
const BOOKISH = /^[והשבלכמ]{0,2}(תנ״ך|מקרא|מקראי|מקראית|מקראיים|תורה|תלמוד|גמרא|חז״ל|אמורא|אמוראים|ארמית|נביא|נביאים|פיוט|איוב|ישעיהו|ירמיהו|יחזקאל|תהלים|תהילים|יהושע|קהלת|איכה|שמואל|אברהם|משה|רחל)$/;
const BOOKS = /(ספר |^ב|[ ,]ב|[ ,]מ|^מ)(בראשית|שמות|ויקרא|במדבר|דברים|שופטים|מלכים|משלי|רות|אסתר|משנה)(?=$|[ ,])/;
const TELLING = /שיר השירים|חכם משנה|(בלשון|לפי) המשנה|קינת דוד|המלך דוד|דוד המלך|בן יעקב|^יעקב|בת שאול/;
/** Everyday readings of the words above. */
const EVERYDAY = /נביא המקדש/;
const RELIGIOUS = { test: (clue: string) => !EVERYDAY.test(clue) && (BOOKS.test(clue) || TELLING.test(clue) || clue.split(/[\s,()־]+/).some((w) => BOOKISH.test(w))) };
/** A clue that leans on the Bible or religious study: a grid gets a couple, never a crowd. */
export const isReligious = (c: Clue) => c.subject === 'bible' || c.subject === 'jewish' || RELIGIOUS.test(c.clue);

/** Abbreviations and crossword-only fillers: real, but nobody says them out loud. */
const FILLERS = new Set(['תנכ', 'רשי', 'רדק', 'חזל', 'גרא', 'אגח', 'בגצ', 'סיג', 'הנ', 'צי', 'לצ', 'זד', 'שת', 'זל', 'תפ', 'גד', 'רז', 'חכ', 'נא', 'רש', 'עת', 'אט', 'טפ']);

/** The answers a grid may be built from: words people actually use, each with a clue that isn't religious. */
export function friendlyAnswers(): Set<string> {
  const modern = new Set(parseBank(modernBank()).clues.map((c) => c.answer));
  const out = new Set<string>();
  for (const [answer, clues] of cluesByAnswer()) {
    if (FILLERS.has(answer)) continue;
    if (modern.has(answer) || (answer.length > 2 && clues.some((c) => c.tier <= 3 && !isReligious(c)))) out.add(answer);
  }
  return out;
}

/** A plain, non-religious clue for an answer, no harder than `top`; undefined when it has none. */
export function plainClues(answer: string, top: Tier): string[] {
  return (cluesByAnswer().get(answer) ?? []).filter((c) => c.tier <= top && !isReligious(c)).map((c) => c.clue);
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
 * answers allow. Answers with a single rating are fixed; the rest fill whichever tier is short.
 * A clue counted in `used` gives way to one that was seen less, even at some cost to the mix.
 */
export function assignClues(options: readonly (readonly Clue[])[], pick: (n: number) => number, level: Difficulty = 3, used?: ReadonlyMap<Clue, number>): Clue[] {
  const want = targetMix(options.length, level);
  const have = zero();
  const times = (c: Clue) => used?.get(c) ?? 0;
  const least = (of: readonly Clue[]) => {
    const min = Math.min(...of.map(times));
    const fresh = of.filter((c) => times(c) === min);
    return fresh[pick(fresh.length)]!;
  };
  const chosen: (Clue | undefined)[] = options.map((o) => (new Set(o.map((c) => c.tier)).size === 1 ? least(o) : undefined));
  for (const c of chosen) if (c) have[c.tier]++;
  // The answers with fewest choices go first, so the flexible ones are left for the end.
  const open = options.map((o, i) => i).filter((i) => !chosen[i]);
  open.sort((a, b) => options[a]!.length - options[b]!.length);
  for (const i of open) {
    // The least seen clue of each rating; of those, the rating furthest short of its target, then the harder.
    const best = TIERS.map((t) => options[i]!.filter((c) => c.tier === t)).filter((l) => l.length).map(least);
    const score = (c: Clue) => want[c.tier] - have[c.tier] - WORN * times(c);
    const c = best.sort((a, b) => score(b) - score(a) || b.tier - a.tier)[0]!;
    chosen[i] = c;
    have[c.tier]++;
  }
  return chosen as Clue[];
}
/** What each earlier appearance of a clue costs, in places short of the mix. */
const WORN = 3;

/** Largest share any one subject may take in a puzzle. */
export const SUBJECT_CAP = 0.3;

export function subjectSpread(clues: readonly Clue[]): { top: Subject | null; share: number; count: number } {
  const counts = new Map<Subject, number>();
  for (const c of clues) counts.set(c.subject, (counts.get(c.subject) ?? 0) + 1);
  let top: Subject | null = null, n = 0;
  for (const [s, k] of counts) if (k > n) (top = s), (n = k);
  return { top, share: clues.length ? n / clues.length : 0, count: counts.size };
}
