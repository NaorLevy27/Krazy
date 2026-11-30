import { landId, LAND_PREFIX, STORY_COUNT } from './city';
import { CHAPTERS, type Chapter, type ChapterId } from './world';

/*
 * The journey: the city grows through one main project at a time. Each project has a price,
 * and she puts stars into it by hand, a little or a lot, whenever she likes. The site climbs
 * through its stages as the stars go in, and once it is full she opens it. Chapters are rows
 * of projects; the first project of each later chapter opens its district.
 *
 * Everything is worked out from the purchase log, so nothing new is stored:
 *  - every investment is a purchase "invest:<project>:<n>" whose price is the stars put in;
 *  - opening a building records "built:<project>" (free) and grants the building itself;
 *  - opening a district records its land purchase "land:<i>" (free: the stars are in already).
 * A city built before the journey existed starts where it is: a project whose building already
 * stands, or whose district is already open, counts as done and is never charged again.
 */

export const INVEST_PREFIX = 'invest:';
export const BUILT_PREFIX = 'built:';

export type JourneyBuild = { readonly kind: 'item'; readonly itemId: string } | { readonly kind: 'land'; readonly index: number };

export interface JourneyProject {
  readonly id: string;
  readonly chapter: ChapterId;
  readonly title: string;
  readonly blurb: string;
  readonly cost: number;
  readonly build: JourneyBuild;
}

const item = (id: string, chapter: ChapterId, itemId: string, cost: number, title: string, blurb: string): JourneyProject => ({ id, chapter, title, blurb, cost, build: { kind: 'item', itemId } });
const land = (id: string, chapter: ChapterId, index: number, cost: number, title: string, blurb: string): JourneyProject => ({ id, chapter, title, blurb, cost, build: { kind: 'land', index } });

export const JOURNEY: readonly JourneyProject[] = [
  item('j-house', 'street', 'pink-house', 20, 'הבית הראשון', 'בית ורוד קטן, והעיר מתחילה'),
  item('j-cafe', 'street', 'cafe', 35, 'בית הקפה', 'מקום לשבת בו בבוקר'),
  item('j-flowers', 'street', 'flower-shop', 50, 'חנות הפרחים', 'זר חדש לכל הרחוב'),

  land('j-square', 'square', 1, 25, 'פותחים את הכיכר', 'רובע חדש, עם מקום לבנות'),
  item('j-bakery', 'square', 'bakery', 50, 'המאפייה', 'ריח של לחם חם בכיכר'),
  item('j-library', 'square', 'library', 70, 'הספרייה', 'אלף סיפורים על המדף'),
  item('j-museum', 'square', 'museum', 90, 'המוזיאון', 'כל ההישגים והאוספים, מתחת לגג אחד'),

  land('j-garden', 'garden', 2, 35, 'פותחים את הגן', 'פינה ירוקה ושקטה'),
  item('j-pond', 'garden', 'pond', 60, 'הבריכה', 'עם שושנות מים'),
  item('j-greenhouse', 'garden', 'greenhouse', 75, 'החממה', 'צמחים מכל העולם'),
  item('j-treehouse', 'garden', 'tree-house', 95, 'בית העץ', 'מקום סודי למעלה'),

  land('j-beach', 'beach', 3, 45, 'פותחים את החוף', 'שקיעות ורוח מלוחה'),
  item('j-beachhouse', 'beach', 'beach-house', 80, 'בית החוף', 'חלונות אל הים'),
  item('j-lighthouse', 'beach', 'lighthouse', 110, 'המגדלור', 'תמיד מוצא את הדרך הביתה'),
  item('j-observatory', 'beach', 'observatory', 130, 'מצפה הכוכבים', 'מכאן רואים כמה רחוק הגעת'),

  item('j-hill', 'home', 'hill-house', 180, 'הבית על הגבעה', 'הבניין האחרון, והעולם שלם'),
];

/** The chapters the journey passes through, in order. */
export const JOURNEY_CHAPTERS: readonly Chapter[] = CHAPTERS.filter((c) => JOURNEY.some((p) => p.chapter === c.id));

export const projectById = (id: string) => JOURNEY.find((p) => p.id === id);
/** Buildings the journey builds: not sold in the shop until they stand in the city. */
export const isJourneyItem = (itemId: string) => JOURNEY.some((p) => p.build.kind === 'item' && p.build.itemId === itemId);
export const investId = (projectId: string, n: string) => `${INVEST_PREFIX}${projectId}:${n}`;
export const builtId = (projectId: string) => `${BUILT_PREFIX}${projectId}`;

interface Rec {
  readonly id: string;
  readonly itemId: string;
  readonly price: number;
}

/** Stars put into each project so far. */
export function investedIn(purchases: readonly Rec[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of purchases) {
    if (!p.id.startsWith(INVEST_PREFIX)) continue;
    const pid = p.id.slice(INVEST_PREFIX.length).split(':')[0]!;
    out.set(pid, (out.get(pid) ?? 0) + p.price);
  }
  return out;
}

export const investedTotal = (purchases: readonly Rec[]) => purchases.reduce((s, p) => s + (p.id.startsWith(INVEST_PREFIX) ? p.price : 0), 0);

/** Whether a project is finished, given what is stored. */
function isDone(p: JourneyProject, owned: ReadonlySet<string>, built: ReadonlySet<string>, invested: ReadonlyMap<string, number>, open: ReadonlySet<number>): boolean {
  if (built.has(p.id)) return true;
  if (p.build.kind === 'land') return open.has(p.build.index) || owned.has(landId(p.build.index));
  // Already standing from before the journey, and nothing put in yet: done, never charged again.
  return owned.has(p.build.itemId) && !(invested.get(p.id) ?? 0);
}

/** 0 fenced plot, 1 foundations and frame, 2 walls up, 3 ready to open. */
export type SiteStage = 0 | 1 | 2 | 3;
export const stageOf = (invested: number, cost: number): SiteStage => {
  const share = cost ? invested / cost : 1;
  return share >= 1 ? 3 : share >= 2 / 3 ? 2 : share >= 1 / 3 ? 1 : 0;
};

export interface JourneyState {
  /** The project being built now, or null once the journey is over. */
  readonly active: JourneyProject | null;
  readonly chapter: Chapter;
  /** 1-based chapter number and how many there are. */
  readonly chapterNo: number;
  readonly chapters: number;
  /** 1-based place of the active project in its chapter, and the chapter's size. */
  readonly step: number;
  readonly steps: number;
  readonly invested: number;
  readonly remaining: number;
  /** 0..1 of the active project. */
  readonly share: number;
  readonly stage: SiteStage;
  /** Fully funded: waiting to be opened. */
  readonly ready: boolean;
  readonly done: ReadonlySet<string>;
  readonly finished: boolean;
}

export function journeyState(purchases: readonly Rec[], open: ReadonlySet<number>): JourneyState {
  const owned = new Set(purchases.map((p) => p.itemId));
  const built = new Set(purchases.filter((p) => p.id.startsWith(BUILT_PREFIX)).map((p) => p.id.slice(BUILT_PREFIX.length)));
  const invested = investedIn(purchases);
  const done = new Set(JOURNEY.filter((p) => isDone(p, owned, built, invested, open)).map((p) => p.id));
  const active = JOURNEY.find((p) => !done.has(p.id)) ?? null;
  const chapterId = active?.chapter ?? JOURNEY[JOURNEY.length - 1]!.chapter;
  const chapter = CHAPTERS.find((c) => c.id === chapterId)!;
  const inChapter = JOURNEY.filter((p) => p.chapter === chapterId);
  const put = active ? Math.min(active.cost, invested.get(active.id) ?? 0) : 0;
  const cost = active?.cost ?? 0;
  return {
    active,
    chapter,
    chapterNo: JOURNEY_CHAPTERS.findIndex((c) => c.id === chapterId) + 1,
    chapters: JOURNEY_CHAPTERS.length,
    step: active ? inChapter.indexOf(active) + 1 : inChapter.length,
    steps: inChapter.length,
    invested: put,
    remaining: cost - put,
    share: cost ? put / cost : 1,
    stage: active ? stageOf(put, cost) : 3,
    ready: !!active && put >= cost,
    done,
    finished: !active,
  };
}

export type InvestCheck = { readonly ok: true; readonly amount: number } | { readonly ok: false; readonly reason: 'done' | 'stars' | 'amount' | 'blocked' };

/**
 * How much of `amount` can go into the active project now: never more than it still needs,
 * never more than she has, never a fraction or nothing. `blocked` while a district can't
 * open yet (the districts already open need a little more building first).
 */
export function checkInvest(state: JourneyState, amount: number, balance: number, blocked = false): InvestCheck {
  if (!state.active || state.ready) return { ok: false, reason: 'done' };
  if (blocked) return { ok: false, reason: 'blocked' };
  const n = Math.floor(amount);
  if (!(n > 0)) return { ok: false, reason: 'amount' };
  const take = Math.min(n, state.remaining);
  if (take > balance) return { ok: false, reason: 'stars' };
  return { ok: true, amount: take };
}

/** Amounts offered on the investment sheet: small steps, then everything that fits. */
export function investChoices(state: JourneyState, balance: number): number[] {
  const most = Math.min(state.remaining, Math.max(0, Math.floor(balance)));
  if (most <= 0) return [];
  const steps = [5, 10, 25].filter((n) => n < most);
  return [...steps, most];
}

/** Districts the journey opens, so the plain land sale never sells a story district. */
export const isStoryLand = (id: string) => id.startsWith(LAND_PREFIX) && Number(id.slice(LAND_PREFIX.length)) < STORY_COUNT;
