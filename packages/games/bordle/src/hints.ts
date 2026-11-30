import {
  bearing,
  byId,
  CASPIAN_ONLY,
  distanceKm,
  ENCLAVED_BY,
  FEATURE_NAME,
  FEATURES_OF,
  LANDLOCKED,
  REGION_IN,
  regionKeyOf,
  SEA_NAME,
  SEAS_OF,
  SHARED_ISLANDS,
  withPrep,
  type Country,
  type Feature,
} from '@krazy/geo';

/*
 * Bordle's hints. One missing neighbour is the focus; every clue is a verified fact about
 * it (region, direction, seas, mountains, rivers, deserts, borders), and the engine picks
 * the fact that best tells it apart from the countries she might be weighing: everything
 * near the central country that she hasn't found or ruled out yet. The steps climb:
 *  0  a direction or a region (narrows, never pins it),
 *  1  physical geography: its seas, or no sea, a range, a river, a desert, an enclave,
 *  2  its borders: which found neighbours it touches, or another country it borders,
 *  3  the first letter and the length of its name (the last step before a reveal).
 * Each step uses a different kind of fact, so consecutive hints never say the same thing.
 */

export type ClueKind = 'position' | 'region' | 'water' | 'nature' | 'border' | 'size' | 'letter';

export interface BordleHint {
  readonly text: string;
  /** The neighbour it is about (for checks only; never shown). */
  readonly focus: string;
  readonly kind: ClueKind;
  /** What fact: e.g. "sea:med", "feature:alps", "between:276,040". */
  readonly key: string;
  /** Share of the other plausible countries the fact rules out, 0..1. */
  readonly narrows: number;
}

interface Who {
  /** "אחת השכנות שחסרות" / "השכנה שעוד חסרה". */
  readonly s: string;
  readonly l: string;
  readonly b: string;
  readonly of: string;
}

interface Clue {
  readonly kind: ClueKind;
  readonly key: string;
  holds(c: Country): boolean;
  say(w: Who, pick: number): string;
}

const DIRS = ['צפון', 'צפון־מזרח', 'מזרח', 'דרום־מזרח', 'דרום', 'דרום־מערב', 'מערב', 'צפון־מערב'];
const DIR_ADJ = ['הצפוני', 'הצפון־מזרחי', 'המזרחי', 'הדרום־מזרחי', 'הדרומי', 'הדרום־מערבי', 'המערבי', 'הצפון־מערבי'];
const sector = (deg: number) => Math.round(deg / 45) % 8;
const letters = (he: string) => [...he].filter((ch) => /[א-ת]/.test(ch));
const pickOf = <T,>(list: readonly T[], k: number): T => list[k % list.length]!;

function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function featureSentence(f: Feature, w: Who): string {
  const { name, kind, plural, fem } = FEATURE_NAME[f];
  if (kind === 'range') return `${name} ${plural ? 'עוברים' : 'עובר'} בשטחה ${w.of}`;
  if (kind === 'river') return `${name} ${fem ? 'זורמת' : 'זורם'} בשטחה ${w.of} או לאורך גבולה`;
  if (kind === 'desert') return `חלק מ${name} נמצא בשטחה ${w.of}`;
  if (f === 'titicaca') return `${name} נמצא על גבולה ${w.of}`;
  return `${w.s} יושבת על חופי ${name}`;
}

/** Every verified fact about `m` that could serve as a clue in this puzzle. */
function cluesFor(m: Country, t: Country, found: readonly Country[]): Clue[] {
  const out: Clue[] = [];
  const T = t.he;

  // Where it lies, seen from the central country: only when the two centres are far enough
  // apart for a compass direction to be true of the border (never for an enclave).
  const dir = sector(bearing(t, m));
  const apart = distanceKm(t, m) >= 0.35 * Math.sqrt(t.area) && ENCLAVED_BY[m.id] !== t.id;
  if (apart) out.push({
    kind: 'position',
    key: `dir:${dir}`,
    holds: (c) => sector(bearing(t, c)) === dir,
    say: (w, k) =>
      pickOf(
        [
          `${w.s} נמצאת מ${DIRS[dir]} ${withPrep('ל', T)}.`,
          `כדאי להסתכל מ${DIRS[dir]} ${withPrep('ל', T)}: שם נמצאת ${w.s}.`,
          `אחד הגבולות שחסרים עובר בצד ${DIR_ADJ[dir]} של ${T}.`,
        ],
        k,
      ),
  });

  const region = regionKeyOf(m.id);
  if (region)
    out.push({
      kind: 'region',
      key: `region:${region}`,
      holds: (c) => regionKeyOf(c.id) === region,
      say: (w, k) => pickOf([`${w.s} נמצאת ${REGION_IN[region]}.`, `שווה לחפש ${REGION_IN[region]}. שם נמצאת ${w.s}.`], k),
    });

  // Water: its seas, two of them together, or none at all.
  const seas = SEAS_OF.get(m.id) ?? [];
  for (const sea of seas)
    out.push({
      kind: 'water',
      key: `sea:${sea}`,
      holds: (c) => (SEAS_OF.get(c.id) ?? []).includes(sea),
      say: (w, k) => pickOf([`${w.l} יש חוף על ${SEA_NAME[sea]}.`, `${w.s} יושבת על חוף ${SEA_NAME[sea]}.`], k),
    });
  for (let i = 0; i < seas.length; i++)
    for (let j = i + 1; j < seas.length; j++) {
      const a = seas[i]!, b = seas[j]!;
      if ((a === 'med' && b === 'adriatic') || (a === 'adriatic' && b === 'med')) continue;
      out.push({
        kind: 'water',
        key: `seas:${a},${b}`,
        holds: (c) => {
          const cs = SEAS_OF.get(c.id) ?? [];
          return cs.includes(a) && cs.includes(b);
        },
        say: (w) => `${w.s} פונה לשני ימים: ${SEA_NAME[a]} ו${SEA_NAME[b]}.`,
      });
    }
  if (LANDLOCKED.has(m.id)) {
    const caspian = CASPIAN_ONLY.has(m.id);
    out.push({
      kind: 'water',
      key: caspian ? 'caspian-only' : 'landlocked',
      holds: (c) => (caspian ? CASPIAN_ONLY.has(c.id) : LANDLOCKED.has(c.id) && !CASPIAN_ONLY.has(c.id)),
      say: (w, k) =>
        caspian
          ? `${w.l} אין מוצא לאוקיינוס, רק חוף על הים הכספי.`
          : pickOf([`${w.s} היא מדינה בלי מוצא לים.`, `${w.l} אין חוף בכלל: היא מוקפת יבשה מכל צד.`], k),
    });
  }

  // Mountains, rivers, deserts, lakes.
  for (const f of FEATURES_OF.get(m.id) ?? [])
    out.push({ kind: 'nature', key: `feature:${f}`, holds: (c) => (FEATURES_OF.get(c.id) ?? []).includes(f), say: (w) => `${featureSentence(f, w)}.` });

  if (ENCLAVED_BY[m.id] === t.id)
    out.push({ kind: 'border', key: 'enclave', holds: (c) => ENCLAVED_BY[c.id] === t.id, say: (w) => `${w.s} היא מובלעת, מוקפת לגמרי בשטחה של ${T}.` });

  // An island it shares with the central country.
  for (const [key, isle] of Object.entries(SHARED_ISLANDS))
    if (isle.ids.includes(m.id) && isle.ids.includes(t.id))
      out.push({
        kind: 'water',
        key: `island:${key}`,
        holds: (c) => isle.ids.includes(c.id),
        say: (w) => `${w.s} חולקת עם ${T} את האי ${isle.name}.`,
      });

  // How many land neighbours it has, when they are few: a fact that sorts candidates fast.
  const count = m.neighbors.length;
  if (count <= 3) {
    const words = ['', 'שכנה יבשתית אחת בלבד', 'רק שתי שכנות יבשתיות', 'רק שלוש שכנות יבשתיות'];
    out.push({
      kind: 'border',
      key: `count:${count}`,
      holds: (c) => c.neighbors.length === count,
      say: (w) => (count === 1 ? `${w.l} יש ${words[1]}: ${T} עצמה.` : `${w.l} יש ${words[count]}, ו${T} היא אחת מהן.`),
    });
  }

  // Its size, when it stands out among the central country's neighbours.
  const near = t.neighbors.map((id) => byId.get(id)!).filter(Boolean).sort((a, b) => a.area - b.area);
  if (near.length > 2 && (near[0]!.id === m.id || near[near.length - 1]!.id === m.id)) {
    const small = near[0]!.id === m.id;
    const rank = (c: Country) => [...near.filter((x) => x.id !== c.id), c].sort((a, b) => a.area - b.area);
    out.push({
      kind: 'size',
      key: small ? 'smallest' : 'largest',
      holds: (c) => (small ? rank(c)[0]!.id === c.id : rank(c)[rank(c).length - 1]!.id === c.id) && t.neighbors.includes(c.id),
      say: (w) => `${w.s} היא ${small ? 'הקטנה' : 'הגדולה'} ביותר מבין השכנות של ${T}.`,
    });
  }

  // Borders: neighbours she has found, or a country beyond.
  const touching = found.filter((f) => m.neighbors.includes(f.id));
  for (let i = 0; i < touching.length; i++)
    for (let j = i + 1; j < touching.length; j++) {
      const a = touching[i]!, b = touching[j]!;
      out.push({
        kind: 'border',
        key: `between:${a.id},${b.id}`,
        holds: (c) => c.neighbors.includes(a.id) && c.neighbors.includes(b.id),
        say: (w) => `${w.s} גובלת גם ${withPrep('ב', a.he)} וגם ${withPrep('ב', b.he)}, ששתיהן כבר על המפה.`,
      });
    }
  for (const f of touching) {
    const d = sector(bearing(f, m));
    out.push({
      kind: 'border',
      key: `touches:${f.id}`,
      holds: (c) => c.neighbors.includes(f.id),
      say: (w, k) =>
        pickOf(
          [`${w.s} גובלת גם ${withPrep('ב', f.he)}, שכבר מצאת. היא נמצאת מ${DIRS[d]} לה.`, `כדאי לחפש ליד ${f.he}, שכבר על המפה: ${w.s} גובלת בה מצד ה${DIRS[d]}.`],
          k,
        ),
    });
  }
  const beyond = m.neighbors
    .map((id) => byId.get(id)!)
    .filter((c) => c && c.id !== t.id && !t.neighbors.includes(c.id))
    .sort((a, b) => b.area - a.area)[0];
  if (beyond)
    out.push({
      kind: 'border',
      key: `beyond:${beyond.id}`,
      holds: (c) => c.neighbors.includes(beyond.id),
      say: (w) => `${w.s} גובלת גם ${withPrep('ב', beyond.he)}, שאינה שכנה של ${T}.`,
    });

  return out;
}

/** The countries she might be weighing: near the central one, not found, not ruled out. */
function candidates(t: Country, ruledOut: ReadonlySet<string>): Country[] {
  const near = t.neighbors.map((id) => byId.get(id)!).filter(Boolean);
  const reach = Math.max(800, ...near.map((n) => distanceKm(t, n))) * 1.3 + 400;
  const out: Country[] = [];
  for (const c of byId.values()) if (c.id !== t.id && !ruledOut.has(c.id) && distanceKm(t, c) <= reach) out.push(c);
  return out;
}

/** How a clue narrows the field: the share of the other candidates it rules out. */
const narrowing = (clue: Clue, m: Country, field: readonly Country[]) => {
  const others = field.filter((c) => c.id !== m.id);
  if (!others.length) return 1;
  return others.filter((c) => !clue.holds(c)).length / others.length;
};

/** Which kinds each step draws on, and how much it aims to narrow (the first steps never pin it). */
const STEPS: readonly { readonly kinds: readonly ClueKind[]; readonly aim: number }[] = [
  { kinds: ['position', 'region'], aim: 0.6 },
  { kinds: ['water', 'nature'], aim: 0.8 },
  { kinds: ['border'], aim: 1 },
];

const OPENERS = [
  ['', 'רמז קטן: ', 'כיוון ראשון: '],
  ['', 'עוד רמז: ', 'כדאי לדעת: '],
  ['', 'רמז חזק יותר: ', 'כמעט שם: '],
  ['', 'רמז אחרון לפני גילוי: '],
];

/** The neighbour hints are about, and the one a reveal gives: the smallest still missing, the one most easily forgotten. */
export function hintFocus(neighbors: readonly string[], found: readonly string[]): string | null {
  const missing = neighbors.filter((id) => !found.includes(id)).map((id) => byId.get(id)!);
  missing.sort((a, b) => a.area - b.area || a.id.localeCompare(b.id));
  return missing[0]?.id ?? null;
}

export interface HintInput {
  readonly answer: string;
  readonly found: readonly string[];
  readonly wrong: readonly string[];
}

/** The hint for this moment, `level` steps in (0 the gentlest), or null when nothing is missing. */
export function bordleHint(p: HintInput, level = 0): BordleHint | null {
  const t = byId.get(p.answer)!;
  const missing = t.neighbors.filter((id) => !p.found.includes(id)).map((id) => byId.get(id)!);
  if (!missing.length) return null;
  const m = byId.get(hintFocus(t.neighbors, p.found)!)!;
  const found = p.found.map((id) => byId.get(id)!).filter(Boolean);
  const field = candidates(t, new Set([...p.found, ...p.wrong]));
  const who: Who =
    missing.length > 1
      ? { s: 'אחת השכנות שחסרות', l: 'לאחת השכנות שחסרות', b: 'באחת השכנות שחסרות', of: 'של אחת השכנות שחסרות' }
      : { s: 'השכנה שעוד חסרה', l: 'לשכנה שעוד חסרה', b: 'בשכנה שעוד חסרה', of: 'של השכנה שעוד חסרה' };
  const seed = hashOf(`${t.id}:${m.id}:${p.found.length}`);
  const step = Math.max(0, Math.floor(level));

  // Steps 0–2 each take the best clue of their kinds, each kind used once; a step with
  // nothing to say passes to the next one, never back to a kind already used.
  // A clue that names a missing neighbour (the Niger river when Niger is missing) gives it away.
  const all = cluesFor(m, t, found)
    .filter((c) => ![0, 1, 2].some((k) => namesAny(c.say(who, k), t.he, missing)))
    .map((c) => ({ c, n: narrowing(c, m, field) }))
    .filter((x) => x.n > 0);
  const used = new Set<ClueKind>();
  const ladder: { c: Clue; n: number }[] = [];
  for (const { kinds, aim } of STEPS) {
    const pool = all.filter((x) => kinds.includes(x.c.kind) && !used.has(x.c.kind));
    if (!pool.length) continue;
    // Closest to the step's aim; clues built on what she has already found (and enclaves,
    // the most telling border fact) win a near tie; then the stronger clue.
    const lean = (x: { c: Clue }) => (/^(touches|between|enclave)/.test(x.c.key) ? 0.45 : 0);
    const score = (x: { c: Clue; n: number }) => Math.abs(x.n - aim) - lean(x);
    pool.sort((a, b) => score(a) - score(b) || b.n - a.n || a.c.key.localeCompare(b.c.key));
    ladder.push(pool[0]!);
    used.add(pool[0]!.c.kind);
  }
  // A step with nothing of its own is filled with the best fact not said yet, so the three
  // steps before the letters are always three different facts.
  const rest = all.filter((x) => !ladder.includes(x)).sort((a, b) => a.n - b.n || a.c.key.localeCompare(b.c.key));
  while (ladder.length < 3 && rest.length) {
    const unusedKind = rest.findIndex((x) => !used.has(x.c.kind));
    const next = rest.splice(unusedKind >= 0 ? unusedKind : 0, 1)[0]!;
    // Keep the order gentle to strong.
    ladder.push(next);
    used.add(next.c.kind);
  }
  const chosen = step < ladder.length ? ladder[step]! : null;

  const opener = pickOf(OPENERS[Math.min(step, 3)]!, seed + step);
  if (chosen) {
    const text = opener + chosen.c.say(who, seed + step);
    return { text: polish(text), focus: m.id, kind: chosen.c.kind, key: chosen.c.key, narrows: chosen.n };
  }

  // The last step: the shape of the name, and its size when that stands out.
  const ls = letters(m.he);
  const byArea = t.neighbors.map((id) => byId.get(id)!).filter(Boolean).sort((a, b) => a.area - b.area);
  const size =
    m.area < 2000
      ? ' היא אחת המדינות הקטנות בעולם.'
      : byArea.length > 2 && byArea[0]!.id === m.id
        ? ` היא השכנה הקטנה ביותר של ${t.he}.`
        : byArea.length > 2 && byArea[byArea.length - 1]!.id === m.id
          ? ` היא השכנה הגדולה ביותר של ${t.he}.`
          : '';
  const text = `${opener}השם ${who.of} מתחיל באות ${ls[0]}, ויש בו ${ls.length} אותיות.${size}`;
  const field1 = field.filter((c) => c.id !== m.id);
  const narrows = field1.length ? field1.filter((c) => letters(c.he)[0] !== ls[0]).length / field1.length : 1;
  return { text: polish(text), focus: m.id, kind: 'letter', key: `letter:${ls[0]}`, narrows };
}

/** Whether `text` names one of `countries` as a word of its own (the central country's own name aside). */
export function namesAny(text: string, central: string, countries: readonly Country[]): boolean {
  const rest = text.split(central).join(' ');
  return countries.some((c) => new RegExp(`(^|[\\s(״"׳'])[בלמוהש]?${c.he.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[\\s.,:;)״"])`).test(rest));
}

/** No doubled spaces. */
const polish = (s: string) => s.replace(/\s{2,}/g, ' ').trim();
