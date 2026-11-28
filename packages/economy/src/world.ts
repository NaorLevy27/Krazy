export type ChapterId = 'street' | 'square' | 'garden' | 'beach' | 'home';

export type ArtId =
  | 'pink-house' | 'tree' | 'cafe' | 'lamp' | 'flower-shop'
  | 'bakery' | 'fountain' | 'library' | 'ice-cream' | 'clock-tower'
  | 'greenhouse' | 'pond' | 'flower-bed' | 'swing' | 'tree-house'
  | 'beach-house' | 'parasol' | 'boat' | 'pier' | 'lighthouse'
  | 'hill-house';

export interface WorldItem {
  readonly id: ArtId;
  readonly name: string;
  readonly blurb: string;
  readonly chapter: ChapterId;
  readonly price: number;
  /** Center x in the chapter scene (0..360), standing on the ground line. */
  readonly x: number;
  /** Footprint for the empty-slot outline. */
  readonly w: number;
  readonly h: number;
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
  { id: 'pink-house', name: 'הבית הוורוד', blurb: 'הבית הראשון ברחוב', chapter: 'street', price: 8, x: 52, w: 64, h: 92 },
  { id: 'tree', name: 'עץ צל', blurb: 'למנוחה בצהריים', chapter: 'street', price: 6, x: 112, w: 40, h: 74 },
  { id: 'cafe', name: 'בית הקפה', blurb: 'קפה ועוגה בכל בוקר', chapter: 'street', price: 14, x: 176, w: 74, h: 84 },
  { id: 'lamp', name: 'פנס רחוב', blurb: 'אור חמים בערב', chapter: 'street', price: 5, x: 236, w: 18, h: 70 },
  { id: 'flower-shop', name: 'חנות הפרחים', blurb: 'זר חדש כל יום', chapter: 'street', price: 16, x: 300, w: 70, h: 86 },

  { id: 'bakery', name: 'המאפייה', blurb: 'קרואסונים חמים', chapter: 'square', price: 18, x: 54, w: 70, h: 90 },
  { id: 'fountain', name: 'המזרקה', blurb: 'משאלה במטבע אחד', chapter: 'square', price: 16, x: 128, w: 60, h: 54 },
  { id: 'library', name: 'הספרייה', blurb: 'אלף סיפורים על המדף', chapter: 'square', price: 24, x: 200, w: 70, h: 104 },
  { id: 'ice-cream', name: 'עגלת גלידה', blurb: 'וניל, תות או שניהם', chapter: 'square', price: 12, x: 262, w: 44, h: 64 },
  { id: 'clock-tower', name: 'מגדל השעון', blurb: 'תמיד בזמן', chapter: 'square', price: 20, x: 318, w: 36, h: 130 },

  { id: 'greenhouse', name: 'החממה', blurb: 'צמחים מכל העולם', chapter: 'garden', price: 22, x: 56, w: 76, h: 72 },
  { id: 'pond', name: 'הבריכה', blurb: 'עם שושנות מים', chapter: 'garden', price: 18, x: 136, w: 72, h: 24 },
  { id: 'flower-bed', name: 'ערוגת פרחים', blurb: 'צבעים לכל עונה', chapter: 'garden', price: 12, x: 200, w: 52, h: 26 },
  { id: 'swing', name: 'נדנדה', blurb: 'גבוה, עוד יותר גבוה', chapter: 'garden', price: 14, x: 252, w: 46, h: 66 },
  { id: 'tree-house', name: 'בית העץ', blurb: 'מקום סודי למעלה', chapter: 'garden', price: 30, x: 314, w: 72, h: 124 },

  { id: 'beach-house', name: 'בית החוף', blurb: 'חלונות אל הים', chapter: 'beach', price: 26, x: 58, w: 72, h: 96 },
  { id: 'parasol', name: 'שמשייה', blurb: 'צל וספר טוב', chapter: 'beach', price: 12, x: 128, w: 50, h: 60 },
  { id: 'boat', name: 'סירת מפרש', blurb: 'יוצאת עם הרוח', chapter: 'beach', price: 18, x: 196, w: 56, h: 70 },
  { id: 'pier', name: 'המזח', blurb: 'לשבת עם הרגליים במים', chapter: 'beach', price: 20, x: 256, w: 66, h: 22 },
  { id: 'lighthouse', name: 'המגדלור', blurb: 'תמיד מוצא את הדרך הביתה', chapter: 'beach', price: 36, x: 320, w: 40, h: 140 },

  { id: 'hill-house', name: 'הבית על הגבעה', blurb: 'הבניין האחרון, והעולם שלם', chapter: 'home', price: 60, x: 180, w: 120, h: 130 },
];

export const FINALE: ArtId = 'hill-house';

export const itemById = (id: string): WorldItem | undefined => ITEMS.find((i) => i.id === id);
export const itemsIn = (chapter: ChapterId): WorldItem[] => ITEMS.filter((i) => i.chapter === chapter);

export function isChapterOpen(chapter: Chapter, owned: ReadonlySet<string>): boolean {
  if (chapter.id === 'home') {
    return ITEMS.filter((i) => i.chapter !== 'home').every((i) => owned.has(i.id));
  }
  if (!chapter.unlockAfter) return true;
  const built = itemsIn(chapter.unlockAfter.chapter).filter((i) => owned.has(i.id)).length;
  return built >= chapter.unlockAfter.built;
}

export type BuyCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'owned' | 'locked' | 'unknown' }
  | { readonly ok: false; readonly reason: 'stars'; readonly missing: number };

export function canBuy(id: string, owned: ReadonlySet<string>, balance: number): BuyCheck {
  const item = itemById(id);
  if (!item) return { ok: false, reason: 'unknown' };
  if (owned.has(id)) return { ok: false, reason: 'owned' };
  const chapter = CHAPTERS.find((c) => c.id === item.chapter)!;
  if (!isChapterOpen(chapter, owned)) return { ok: false, reason: 'locked' };
  if (balance < item.price) return { ok: false, reason: 'stars', missing: item.price - balance };
  return { ok: true };
}

export const totalWorldPrice = (): number => ITEMS.reduce((s, i) => s + i.price, 0);
