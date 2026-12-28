import { CITY, isCityKind } from './cityConfig';

export type ChapterId = 'street' | 'square' | 'garden' | 'beach' | 'home';

export type ArtId =
  | 'pink-house' | 'tree' | 'cafe' | 'lamp' | 'flower-shop'
  | 'bakery' | 'fountain' | 'library' | 'ice-cream' | 'clock-tower'
  | 'greenhouse' | 'pond' | 'flower-bed' | 'swing' | 'tree-house'
  | 'beach-house' | 'parasol' | 'boat' | 'pier' | 'lighthouse'
  | 'hill-house'
  | 'statue' | 'balloon' | 'carousel' | 'gazebo'
  | 'bench' | 'bush' | 'mailbox' | 'signpost' | 'picnic'
  | 'arcade' | 'museum' | 'observatory'
  | 'gumball' | 'cabinet'
  | 'path'
  | 'hall' | 'mill' | 'quarry' | 'warehouse' | 'builders' | 'workshop' | 'market'
  | 'house' | 'house2' | 'house3' | 'house4' | 'mill2' | 'quarry2' | 'wall'
  | 'grass'
  | 'wildflowers';

export interface WorldItem {
  readonly id: ArtId;
  readonly name: string;
  readonly blurb: string;
  readonly chapter: ChapterId;
  readonly price: number;
  /** Footprint on the city grid: 1×1 or 2×2 tiles. */
  readonly size: 1 | 2;
  /** Landmarks exist once per city; everything else can be bought again and again. */
  readonly landmark?: boolean;
  /** @deprecated kept for older saves; every non-landmark repeats. */
  readonly repeatable?: boolean;
  /** Boats and piers stand on water; everything else on land. */
  readonly onWater?: boolean;
  /** Ground pieces (paths, grass, flowers): drawn flat, laid tile by tile, not counted as buildings. */
  readonly flat?: boolean;
  /** City buildings open with the city's level. */
  readonly minLevel?: number;
  /** A building with something to do inside: its screen. */
  readonly visit?: 'museum' | 'observatory';
}

export interface Chapter {
  readonly id: ChapterId;
  readonly name: string;
  readonly tagline: string;
  /** Built items needed in the previous chapter to open this one. */
  readonly unlockAfter?: { readonly chapter: ChapterId; readonly built: number };
}

export const CHAPTERS: readonly Chapter[] = [
  { id: 'street', name: 'הרחוב הראשון', tagline: 'כאן הכל מתחיל' },
  { id: 'square', name: 'הכיכר', tagline: 'ריח של מאפים ומים מפכים', unlockAfter: { chapter: 'street', built: 3 } },
  { id: 'garden', name: 'הגן', tagline: 'פינה ירוקה ושקטה', unlockAfter: { chapter: 'square', built: 3 } },
  { id: 'beach', name: 'החוף', tagline: 'שקיעות ורוח מלוחה', unlockAfter: { chapter: 'garden', built: 3 } },
  { id: 'home', name: 'הגבעה', tagline: 'מכאן רואים את כל העולם' },
];

export const ITEMS: readonly WorldItem[] = [
  { id: 'pink-house', name: 'הבית הוורוד', blurb: 'הבית הראשון ברחוב', chapter: 'street', price: 8, size: 1, repeatable: true },
  { id: 'tree', name: 'עץ צל', blurb: 'למנוחה בצהריים', chapter: 'street', price: 6, size: 1, repeatable: true },
  { id: 'cafe', name: 'בית הקפה', blurb: 'קפה ועוגה בכל בוקר', chapter: 'street', price: 14, size: 1, repeatable: true },
  { id: 'lamp', name: 'פנס רחוב', blurb: 'אור חמים בערב', chapter: 'street', price: 5, size: 1, repeatable: true },
  { id: 'flower-shop', name: 'חנות הפרחים', blurb: 'זר חדש כל יום', chapter: 'street', price: 16, size: 1, repeatable: true },

  { id: 'bakery', name: 'המאפייה', blurb: 'קרואסונים חמים', chapter: 'square', price: 18, size: 1, repeatable: true },
  { id: 'fountain', name: 'המזרקה', blurb: 'משאלה במטבע אחד', chapter: 'square', price: 16, size: 1, repeatable: true },
  { id: 'library', landmark: true, name: 'הספרייה', blurb: 'אלף סיפורים על המדף', chapter: 'square', price: 24, size: 1 },
  { id: 'ice-cream', name: 'עגלת גלידה', blurb: 'וניל, תות או שניהם', chapter: 'square', price: 12, size: 1, repeatable: true },
  { id: 'clock-tower', landmark: true, name: 'מגדל השעון', blurb: 'תמיד בזמן', chapter: 'square', price: 20, size: 1 },

  { id: 'greenhouse', name: 'החממה', blurb: 'צמחים מכל העולם', chapter: 'garden', price: 22, size: 1, repeatable: true },
  { id: 'pond', name: 'הבריכה', blurb: 'עם שושנות מים', chapter: 'garden', price: 18, size: 1, repeatable: true },
  { id: 'flower-bed', name: 'ערוגת פרחים', blurb: 'צבעים לכל עונה', chapter: 'garden', price: 12, size: 1, repeatable: true },
  { id: 'swing', name: 'נדנדה', blurb: 'גבוה, עוד יותר גבוה', chapter: 'garden', price: 14, size: 1, repeatable: true },
  { id: 'tree-house', landmark: true, name: 'בית העץ', blurb: 'מקום סודי למעלה', chapter: 'garden', price: 30, size: 1 },

  { id: 'beach-house', name: 'בית החוף', blurb: 'חלונות אל הים', chapter: 'beach', price: 26, size: 1, repeatable: true },
  { id: 'parasol', name: 'שמשייה', blurb: 'צל וספר טוב', chapter: 'beach', price: 12, size: 1, repeatable: true },
  { id: 'boat', name: 'סירת מפרש', blurb: 'יוצאת עם הרוח', chapter: 'beach', price: 18, size: 1, onWater: true, repeatable: true },
  { id: 'pier', name: 'המזח', blurb: 'לשבת עם הרגליים במים', chapter: 'beach', price: 20, size: 1, onWater: true, repeatable: true },
  { id: 'lighthouse', landmark: true, name: 'המגדלור', blurb: 'תמיד מוצא את הדרך הביתה', chapter: 'beach', price: 36, size: 1 },

  { id: 'path', name: 'שביל', blurb: 'דרך אבנים שהתושבים הולכים בה', chapter: 'street', price: 1, size: 1, repeatable: true, flat: true },
  { id: 'grass', name: 'דשא', blurb: 'משבצת ירוקה ורכה', chapter: 'street', price: 1, size: 1, repeatable: true, flat: true },
  { id: 'wildflowers', name: 'פרחי בר', blurb: 'כלניות ופרגים בין הדשא', chapter: 'street', price: 2, size: 1, repeatable: true, flat: true },

  { id: 'wall', name: 'חומה', blurb: 'מתחברת לבד, ומשתבחת עם העירייה', chapter: 'street', price: 1, size: 1, repeatable: true, flat: true },

  { id: 'hill-house', landmark: true, name: 'הבית על הגבעה', blurb: 'הבניין האחרון, והעולם שלם', chapter: 'home', price: 60, size: 2 },
];

export const FINALE: ArtId = 'hill-house';

/**
 * Special decorations: bought in the shop's "מיוחדים" tab (dear, a place to spend stars once
 * the stages are built), or won on the daily spin. Never asked for by residents, not part of
 * unlocking stages or finishing the world. They stand anywhere a building can.
 */
export const PRIZE_ITEMS: readonly WorldItem[] = [
  { id: 'statue', name: 'פסל הכוכב', blurb: 'זהב טהור, כמעט', chapter: 'street', price: 80, size: 1, repeatable: true },
  { id: 'balloon', name: 'כדור פורח', blurb: 'קשור לקרקע, בינתיים', chapter: 'street', price: 60, size: 1, repeatable: true },
  { id: 'carousel', name: 'קרוסלה', blurb: 'סיבוב אחד ועוד אחד', chapter: 'street', price: 100, size: 1, repeatable: true },
  { id: 'gazebo', name: 'ביתן הנגינה', blurb: 'מוזיקה בערבי קיץ', chapter: 'street', price: 90, size: 1, repeatable: true },
];

export const isPrizeItem = (id: string) => PRIZE_ITEMS.some((i) => i.id === id);

/**
 * Small, cheap things to buy often: something affordable on any day. Sold in their stage's
 * shelf, but not part of finishing the world, and never asked for by residents.
 */
export const EXTRA_ITEMS: readonly WorldItem[] = [
  { id: 'bench', name: 'ספסל', blurb: 'לשבת רגע ולהסתכל', chapter: 'street', price: 4, size: 1, repeatable: true },
  { id: 'bush', name: 'שיח', blurb: 'ירוק ועגול', chapter: 'street', price: 3, size: 1, repeatable: true },
  { id: 'mailbox', name: 'תיבת דואר', blurb: 'מכתבים מחכים', chapter: 'street', price: 4, size: 1, repeatable: true },
  { id: 'signpost', name: 'שלט הכוונה', blurb: 'לכיכר, לגן, לים', chapter: 'square', price: 5, size: 1, repeatable: true },
  { id: 'picnic', name: 'שולחן פיקניק', blurb: 'סנדוויצ\'ים בצל', chapter: 'garden', price: 6, size: 1, repeatable: true },
];

/**
 * City buildings with a place to visit inside, built like every special building.
 */
export const CIVIC_ITEMS: readonly WorldItem[] = [
  { id: 'arcade', landmark: true, name: 'מכון המשחקים', blurb: 'בניין משחקים ישן ואהוב', chapter: 'street', price: 60, size: 1 },
  { id: 'museum', landmark: true, name: 'המוזיאון', blurb: 'כל ההישגים, השיאים והאוספים שלך', chapter: 'street', price: 90, size: 1, minLevel: 5, visit: 'museum' },
  { id: 'observatory', landmark: true, name: 'מצפה הכוכבים', blurb: 'מכאן רואים כמה רחוק הגעת', chapter: 'street', price: 150, size: 1, minLevel: 8, visit: 'observatory' },
];

/** Won only at the arcade's prize counter, for tickets. */
export const ARCADE_ITEMS: readonly WorldItem[] = [
  { id: 'gumball', name: 'מכונת מסטיק', blurb: 'פרס מהארקייד', chapter: 'street', price: 0, size: 1, repeatable: true },
  { id: 'cabinet', name: 'מכונת ארקייד', blurb: 'פרס נדיר מהארקייד', chapter: 'street', price: 0, size: 1, repeatable: true },
];

/**
 * The working buildings: they go up through the city's own economy (cityConfig.ts), never the
 * shop. Here only for the map: a name, a size and a place to stand.
 */
export const CITY_ITEMS: readonly WorldItem[] = (['hall', 'mill', 'quarry', 'warehouse', 'builders', 'workshop', 'market', 'house', 'house2', 'house3', 'house4', 'mill2', 'quarry2'] as const).map((id) => ({
  id, name: CITY.buildings[id].name, blurb: CITY.buildings[id].blurb, chapter: 'street', price: 0, size: id === 'hall' ? 2 : 1, landmark: true,
}));

const CATALOG: readonly WorldItem[] = [...CITY_ITEMS, ...ITEMS, ...EXTRA_ITEMS, ...PRIZE_ITEMS, ...CIVIC_ITEMS, ...ARCADE_ITEMS];

export const itemById = (id: string): WorldItem | undefined => CATALOG.find((i) => i.id === id);
/** What a stage's shelf sells: its story items and its small extras. */
export const itemsIn = (chapter: ChapterId): WorldItem[] => [...ITEMS, ...EXTRA_ITEMS].filter((i) => i.chapter === chapter && !isCityKind(i.id));

/** The district each later chapter lives in: earned by building, then bought with stars. */
export const CHAPTER_LAND: Partial<Record<ChapterId, string>> = { square: 'land:1', garden: 'land:2', beach: 'land:3' };

/** Whether she has built enough to be allowed to open a chapter. */
export function isChapterEarned(chapter: Chapter, owned: ReadonlySet<string>): boolean {
  if (chapter.id === 'home') return owned.has(FINALE);
  if (!chapter.unlockAfter) return true;
  const built = ITEMS.filter((i) => i.chapter === chapter.unlockAfter!.chapter && !i.flat && owned.has(i.id)).length;
  return built >= chapter.unlockAfter.built;
}

/** Open: earned, and its district paid for (or already built in, from before districts had a price). */
export function isChapterOpen(chapter: Chapter, owned: ReadonlySet<string>): boolean {
  const land = CHAPTER_LAND[chapter.id];
  // A district opened by the city's workers is open, whatever else is built.
  if (land && owned.has(land)) return true;
  if (!isChapterEarned(chapter, owned)) return false;
  // Built in from before districts had a price. A present alone (the fountain) doesn't open a district.
  return !land || ITEMS.some((i) => i.chapter === chapter.id && i.id !== 'fountain' && !isCityKind(i.id) && owned.has(i.id));
}

export type BuyCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'owned' | 'locked' | 'unknown' }
  | { readonly ok: false; readonly reason: 'stars'; readonly missing: number };

export function canBuy(id: string, owned: ReadonlySet<string>, balance: number): BuyCheck {
  const item = itemById(id);
  if (!item) return { ok: false, reason: 'unknown' };
  if (isCityKind(id)) return { ok: false, reason: owned.has(id) ? 'owned' : 'locked' };
  if (owned.has(id) && item.landmark) return { ok: false, reason: 'owned' };
  const chapter = CHAPTERS.find((c) => c.id === item.chapter)!;
  if (!isChapterOpen(chapter, owned)) return { ok: false, reason: 'locked' };
  if (balance < item.price) return { ok: false, reason: 'stars', missing: item.price - balance };
  return { ok: true };
}

export const totalWorldPrice = (): number => ITEMS.filter((i) => !i.flat).reduce((s, i) => s + i.price, 0);

/** What a thing is, for sorting the shop and the store: buildings, nature, decor, water, ground. */
export type ItemKind = 'building' | 'nature' | 'decor' | 'water' | 'ground';

export const KIND_ORDER: readonly ItemKind[] = ['building', 'nature', 'decor', 'water', 'ground'];

export const KIND_LABEL: Record<ItemKind, string> = {
  building: 'מבנים',
  nature: 'טבע',
  decor: 'קישוטים',
  water: 'על המים',
  ground: 'שבילים ומשטחים',
};

const NATURE = new Set<string>(['tree', 'pond', 'flower-bed', 'bush']);
const DECOR = new Set<string>(['gumball', 'cabinet', 'lamp', 'fountain', 'ice-cream', 'swing', 'parasol', 'statue', 'balloon', 'carousel', 'gazebo', 'bench', 'mailbox', 'signpost', 'picnic']);

export function kindOf(item: WorldItem): ItemKind {
  if (item.flat) return 'ground';
  if (item.onWater) return 'water';
  if (NATURE.has(item.id)) return 'nature';
  if (DECOR.has(item.id)) return 'decor';
  return 'building';
}

/** Items grouped by kind, in kind order, empty kinds left out. */
export function byKind<T>(things: readonly T[], item: (t: T) => WorldItem | undefined): { kind: ItemKind; items: T[] }[] {
  return KIND_ORDER.map((kind) => ({ kind, items: things.filter((t) => { const i = item(t); return i ? kindOf(i) === kind : false; }) })).filter((g) => g.items.length > 0);
}
