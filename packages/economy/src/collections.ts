import { CITY } from './cityConfig';
import { FURN_PREFIX } from './home';
import { WEAR_PREFIX } from './avatar';

/*
 * Collections: sets of things to own. A piece counts once it is bought (city items by their
 * id, furniture and clothes by theirs). A finished set is thanked for once, in wood
 * and stone.
 */

export type Rarity = 'common' | 'rare' | 'legendary';

export interface Piece {
  /** What to own: a city item id, or furn:… / wear:… */
  readonly id: string;
  readonly name: string;
  readonly rarity: Rarity;
}

export interface Collection {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly pieces: readonly Piece[];
}

const c = (id: string, name: string, rarity: Rarity = 'common'): Piece => ({ id, name, rarity });

export const COLLECTIONS: readonly Collection[] = [
  { id: 'garden', name: 'גן פורח', icon: '🌷', pieces: [c('tree', 'עץ צל'), c('bush', 'שיח'), c('flower-bed', 'ערוגת פרחים'), c('wildflowers', 'פרחי בר'), c('pond', 'הבריכה', 'rare'), c('greenhouse', 'החממה', 'rare')] },
  { id: 'street', name: 'חיי רחוב', icon: '🏘️', pieces: [c('bench', 'ספסל'), c('lamp', 'פנס רחוב'), c('mailbox', 'תיבת דואר'), c('signpost', 'שלט הכוונה'), c('cafe', 'בית הקפה', 'rare'), c('bakery', 'המאפייה', 'rare')] },
  { id: 'beach', name: 'קיץ בחוף', icon: '🏖️', pieces: [c('parasol', 'שמשייה'), c('boat', 'סירת מפרש'), c('pier', 'המזח'), c('beach-house', 'בית החוף', 'rare'), c('lighthouse', 'המגדלור', 'legendary')] },
  { id: 'landmarks', name: 'סמלי העיר', icon: '🏛️', pieces: [c('library', 'הספרייה', 'rare'), c('clock-tower', 'מגדל השעון', 'rare'), c('tree-house', 'בית העץ', 'rare'), c('museum', 'המוזיאון', 'legendary'), c('observatory', 'מצפה הכוכבים', 'legendary')] },
  { id: 'rare', name: 'נדירים', icon: '💎', pieces: [c('statue', 'פסל הכוכב', 'legendary'), c('balloon', 'כדור פורח', 'rare'), c('carousel', 'קרוסלה', 'legendary'), c('gazebo', 'ביתן הנגינה', 'rare')] },
  { id: 'home', name: 'בית חם', icon: '🛋️', pieces: [c(`${FURN_PREFIX}sofa`, 'ספה'), c(`${FURN_PREFIX}rug`, 'שטיח'), c(`${FURN_PREFIX}lamp`, 'מנורת רצפה'), c(`${FURN_PREFIX}bookcase`, 'כוננית ספרים'), c(`${FURN_PREFIX}window`, 'חלון'), c(`${FURN_PREFIX}cat`, 'חתול', 'rare')] },
  { id: 'plush', name: 'בובות מהארקייד', icon: '🧸', pieces: [c('plush:bear', 'דובי'), c('plush:bunny', 'ארנבונה'), c('plush:cat', 'חתלתול', 'rare'), c('plush:dino', 'דינוזאור', 'rare'), c('plush:unicorn', 'חד קרן', 'legendary')] },
  { id: 'hats', name: 'מגירת הכובעים', icon: '🎩', pieces: [c(`${WEAR_PREFIX}cap`, 'כובע מצחייה'), c(`${WEAR_PREFIX}beanie`, 'כובע צמר'), c(`${WEAR_PREFIX}straw`, 'כובע קש'), c(`${WEAR_PREFIX}crown`, 'כתר', 'legendary')] },
];

export const COLLECTION_PREFIX = 'col:';
/** What a finished set gives, once: the server hands it over. */
export const COLLECTION_GIFT = CITY.gifts.collection;

export interface CollectionStatus {
  readonly collection: Collection;
  readonly have: ReadonlySet<string>;
  readonly done: boolean;
  readonly claimed: boolean;
}

export function collectionStatus(owned: ReadonlySet<string>, claimed: ReadonlySet<string>): CollectionStatus[] {
  // The plush set came from an arcade that has since closed: shown only to someone who has pieces of it.
  return COLLECTIONS.filter((col) => col.id !== 'plush' || col.pieces.some((p) => owned.has(p.id))).map((col) => {
    const have = new Set(col.pieces.filter((p) => owned.has(p.id)).map((p) => p.id));
    return { collection: col, have, done: have.size === col.pieces.length, claimed: claimed.has(`${COLLECTION_PREFIX}${col.id}`) };
  });
}
