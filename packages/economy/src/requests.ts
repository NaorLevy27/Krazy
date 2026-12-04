import { landPrice, type Layout } from './city';
import { isJourneyItem } from './journey';
import { CHAPTERS, isChapterOpen, ITEMS, itemById, type ArtId } from './world';

/*
 * What the residents ask for. A request names a building (or a new district); once the city
 * has one more of it than when they asked, it is done and she collects a few bonus stars.
 * A new request turns up every so often, up to three at a time.
 */

export interface CityRequest {
  readonly id: string;
  readonly kind: 'build' | 'land';
  /** The building asked for (build requests). */
  readonly itemId?: string;
  /** Which resident asked: their walker index, which also fixes their name. */
  readonly resident: number;
  readonly text: string;
  readonly reward: number;
  /** How many of the item stood in the city (or how many districts were open) when asked. */
  readonly baseline: number;
  readonly at: number;
}

export interface RequestBook {
  readonly active: readonly CityRequest[];
  /** When the last request turned up. */
  readonly lastAt: number;
  /** Requests fulfilled so far. */
  readonly served: number;
}

export const EMPTY_BOOK: RequestBook = { active: [], lastAt: 0, served: 0 };
export const MAX_REQUESTS = 3;
/** A new request every forty minutes or so, while fewer than three are open. */
export const REQUEST_EVERY_MS = 40 * 60_000;

/** What residents say when they ask; addressed to her. */
const ASKS: Record<Exclude<ArtId, 'path' | 'grass' | 'wildflowers' | 'statue' | 'balloon' | 'carousel' | 'gazebo' | 'bench' | 'bush' | 'mailbox' | 'signpost' | 'picnic' | 'arcade' | 'museum' | 'observatory' | 'gumball' | 'cabinet'>, readonly string[]> = {
  'pink-house': ['החברים שלי רוצים לעבור לגור פה. אפשר עוד בית?', 'קשה למצוא פה דירה. עוד בית ורוד?'],
  tree: ['חם נורא ברחוב. אפשר עץ צל?', 'העיר צריכה עוד ירוק. עץ אחד?'],
  cafe: ['אין לי איפה לשתות קפה בבוקר. בית קפה?', 'נפגשים על קפה? רק צריך עוד בית קפה'],
  lamp: ['בערב חשוך פה. אפשר פנס רחוב?', 'בלילה לא רואים כלום ברחוב. פנס?'],
  'flower-shop': ['רציתי לקנות זר ואין איפה. חנות פרחים?', 'יש לי דייט! איפה קונים פה פרחים?'],
  bakery: ['חסר לי הריח של לחם טרי. מאפייה?', 'בא לי קרואסון חם. אפשר מאפייה?'],
  fountain: ['רוצה לזרוק מטבע ולבקש משאלה. מזרקה?', 'כיכר בלי מזרקה זה עצוב'],
  library: ['סיימתי את כל הספרים שלי. ספרייה?', 'איפה אפשר לקרוא בשקט בעיר הזאת?'],
  'ice-cream': ['הילדים מבקשים גלידה. עגלת גלידה?', 'יום חם כזה בלי גלידה?'],
  'clock-tower': ['כולם פה מאחרים. מגדל שעון יעזור', 'מישהו יודע מה השעה? חסר פה מגדל שעון'],
  greenhouse: ['יש לי שתילים בלי בית. חממה?', 'רוצה לגדל עגבניות. אפשר חממה?'],
  pond: ['הברווזים מחפשים בריכה', 'בא לי לשבת ליד מים. בריכה בגן?'],
  'flower-bed': ['העיר צריכה עוד צבע. ערוגת פרחים?', 'הדבורים רעבות! עוד ערוגה?'],
  swing: ['לילדים אין איפה לשחק. נדנדה?', 'חסרות לי הנדנדות מהילדות'],
  'tree-house': ['תמיד חלמתי על בית עץ', 'הילדים רוצים מקום סודי. בית עץ?'],
  'beach-house': ['אני רוצה לגור מול הים. בית חוף?', 'משפחה שלמה רוצה לעבור לחוף'],
  parasol: ['השמש בחוף שורפת. שמשייה?', 'אין צל על החול. שמשייה אחת?'],
  boat: ['רוצה לצאת להפלגה. סירת מפרש?', 'הים קורא לי. אפשר סירה?'],
  pier: ['אפשר מזח לשבת עליו מול השקיעה?', 'הדייגים צריכים מזח'],
  lighthouse: ['הסירות הולכות לאיבוד בלילה. מגדלור?', 'בלי מגדלור החוף חשוך'],
  'hill-house': ['שמעתי שאפשר לבנות בית על הגבעה...', 'מהגבעה רואים הכל. בית שם?'],
};

const LAND_ASKS = ['צפוף פה! אפשר רובע חדש?', 'אין יותר מקום לבנות. מרחיבים את העיר?', 'בן דוד שלי רוצה לעבור, אבל אין מקום. רובע חדש?'];

export interface RequestContext {
  readonly owned: ReadonlySet<string>;
  readonly open: ReadonlySet<number>;
  readonly layout: Layout;
  /** Residents walking the streets: a request comes from one of them. */
  readonly walkers: number;
  /** The district that can be bought next, if any. */
  readonly nextLand: number | null;
}

const placedCount = (layout: Layout, itemId: string) => layout.filter((p) => p.itemId === itemId).length;

/**
 * Buildings she can buy right now: chapter open, landmarks only while not yet built, and
 * none of the journey's buildings until the journey has put them up (before that they are
 * not for sale, so a request for one could never be met).
 */
function askable(owned: ReadonlySet<string>): ArtId[] {
  return ITEMS.filter((i) => {
    const chapter = CHAPTERS.find((c) => c.id === i.chapter)!;
    return !i.flat && isChapterOpen(chapter, owned) && !(i.landmark && owned.has(i.id)) && !(isJourneyItem(i.id) && !owned.has(i.id));
  }).map((i) => i.id);
}

export function rewardFor(kind: CityRequest['kind'], itemId: string | undefined, nextLand: number | null): number {
  if (kind === 'land') return Math.max(8, Math.round(landPrice(nextLand ?? 0) * 0.25));
  return Math.max(3, Math.round((itemById(itemId ?? '')?.price ?? 6) * 0.6));
}

/** A new request, or null when nothing sensible can be asked (or nobody is out walking). */
export function makeRequest(ctx: RequestContext, active: readonly CityRequest[], rand: () => number, now: number): CityRequest | null {
  const busy = new Set(active.map((r) => r.resident));
  const free = [...Array(ctx.walkers).keys()].filter((i) => !busy.has(i));
  if (!free.length) return null;
  const resident = free[Math.floor(rand() * free.length)]!;
  const id = `req:${now.toString(36)}:${Math.floor(rand() * 1e6).toString(36)}`;
  const askingLand = active.some((r) => r.kind === 'land');
  if (ctx.nextLand !== null && !askingLand && rand() < 0.2) {
    return {
      id,
      kind: 'land',
      resident,
      text: LAND_ASKS[Math.floor(rand() * LAND_ASKS.length)]!,
      reward: rewardFor('land', undefined, ctx.nextLand),
      baseline: ctx.open.size,
      at: now,
    };
  }
  const asked = new Set(active.map((r) => r.itemId));
  // Things the city has few of come up first: nobody asks for a fifth lamp before a first cafe.
  const options = askable(ctx.owned)
    .filter((id) => !asked.has(id))
    .map((id) => ({ id, weight: 1 / (1 + placedCount(ctx.layout, id)) }));
  if (!options.length) return null;
  let roll = rand() * options.reduce((s, o) => s + o.weight, 0);
  const pick = options.find((o) => (roll -= o.weight) <= 0) ?? options[options.length - 1]!;
  const lines = ASKS[pick.id as keyof typeof ASKS];
  return {
    id,
    kind: 'build',
    itemId: pick.id,
    resident,
    text: lines[Math.floor(rand() * lines.length)]!,
    reward: rewardFor('build', pick.id, ctx.nextLand),
    baseline: placedCount(ctx.layout, pick.id),
    at: now,
  };
}

export function isFulfilled(req: CityRequest, layout: Layout, open: ReadonlySet<number>): boolean {
  return req.kind === 'land' ? open.size > req.baseline : placedCount(layout, req.itemId ?? '') > req.baseline;
}

/**
 * The book after time has passed: a first request straight away for a new city, then one
 * every REQUEST_EVERY_MS, up to MAX_REQUESTS. Requests whose resident no longer walks are
 * handed to someone who does.
 */
export function tickRequests(book: RequestBook, ctx: RequestContext, now: number, rand: () => number): RequestBook {
  if (ctx.walkers === 0) return book;
  // A request that can no longer be met (its building isn't for sale) makes way at once.
  const can = new Set(askable(ctx.owned));
  const kept = book.active.filter((r) => r.kind === 'land' || can.has(r.itemId as ArtId) || isFulfilled(r, ctx.layout, ctx.open));
  let active = kept.map((r) => (r.resident < ctx.walkers ? r : { ...r, resident: r.resident % ctx.walkers }));
  if (kept.length === book.active.length && active.every((r, i) => r === book.active[i])) active = book.active as CityRequest[];
  let lastAt = kept.length < book.active.length ? Math.min(book.lastAt, now - REQUEST_EVERY_MS) : book.lastAt;
  const due = lastAt === 0 || now - lastAt >= REQUEST_EVERY_MS;
  if (due && active.length < MAX_REQUESTS) {
    const next = makeRequest(ctx, active, rand, now);
    if (next) {
      active = [...active, next];
      lastAt = now;
    }
  }
  return active === book.active && lastAt === book.lastAt ? book : { ...book, active, lastAt };
}

/** Collecting a fulfilled request: off the list, and the next one may come a little sooner. */
export function serve(book: RequestBook, id: string, now: number): RequestBook {
  if (!book.active.some((r) => r.id === id)) return book;
  return { active: book.active.filter((r) => r.id !== id), served: book.served + 1, lastAt: Math.min(book.lastAt, now - REQUEST_EVERY_MS / 2) };
}

/* ---------------- town size ---------------- */

export const TOWN_SIZES: readonly { readonly at: number; readonly name: string }[] = [
  { at: 0, name: 'שכונה' },
  { at: 8, name: 'כפר' },
  { at: 20, name: 'עיירה' },
  { at: 40, name: 'עיר' },
  { at: 80, name: 'כרך' },
  { at: 150, name: 'מטרופולין' },
  { at: 300, name: 'עיר בירה' },
];

/** Which size the city has reached, the next one, and how far along the way it is. */
export function townSize(pop: number): { name: string; next: { name: string; at: number } | null; progress: number; missing: number } {
  let i = 0;
  while (i + 1 < TOWN_SIZES.length && pop >= TOWN_SIZES[i + 1]!.at) i++;
  const here = TOWN_SIZES[i]!;
  const next = TOWN_SIZES[i + 1] ?? null;
  if (!next) return { name: here.name, next: null, progress: 1, missing: 0 };
  return { name: here.name, next, progress: (pop - here.at) / (next.at - here.at), missing: next.at - pop };
}
