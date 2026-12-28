/*
 * Krazy City, in numbers: every cost, time, rate and limit of the city's economy lives here
 * and nowhere else. The server holds the same table (krazy.city_config, written by a
 * migration generated from this file; a test fails when the two differ) and is the one that
 * decides. The app reads it to show prices and to say in advance what is missing.
 *
 * Stars are earned in Krazy's games alone. Nothing here gives stars.
 */

export type CityResource = 'wood' | 'stone';

export type CityKind =
  | 'hall' | 'mill' | 'quarry' | 'warehouse' | 'builders' | 'workshop' | 'market'
  | 'house' | 'house2' | 'house3' | 'house4' | 'mill2' | 'quarry2'
  | 'library' | 'clock-tower' | 'museum' | 'tree-house' | 'arcade' | 'lighthouse' | 'observatory' | 'hill-house';

/** A thing the city's workers can work on: a building, or the next district. */
export type CityTarget = CityKind | 'land';

export interface CityLevel {
  readonly stars: number;
  readonly wood: number;
  readonly stone: number;
  readonly minutes: number;
  /** Town hall level this level needs. */
  readonly hall: number;
  /** Other buildings that must stand at least this high. */
  readonly needs?: Partial<Record<CityKind, number>>;
}

export interface CityBuilding {
  readonly name: string;
  readonly blurb: string;
  /** What it is for: decides what the card shows and what its levels do. */
  readonly type: 'hall' | 'producer' | 'storage' | 'workers' | 'boost' | 'market' | 'special';
  /** One of several alike: the one it looks like. */
  readonly like?: CityKind;
  /** What a producer makes. */
  readonly makes?: CityResource;
  /** One entry per level, the first being the building itself. */
  readonly levels: readonly CityLevel[];
  /** What each level gives: units an hour, room, workers, percent of production, or units a day. */
  readonly gives?: readonly number[];
  /** A home: how many people live in it, by level. */
  readonly people?: readonly number[];
  /** What each level is called, when it becomes something else. */
  readonly stages?: readonly string[];
  /** The market: units received for each unit given, by level. */
  readonly rate?: readonly number[];
}

export interface CityConfig {
  readonly version: number;
  readonly start: Readonly<Record<CityResource, number>>;
  /** A producer fills up in this many hours, at every level. */
  readonly fillHours: number;
  /** Collecting pays a little more the fuller the building is; the first that fits, percent. */
  readonly bonus: readonly { readonly from: number; readonly percent: number }[];
  /** Room for each resource before there is a warehouse. */
  readonly baseStorage: number;
  /** Room every opened district adds. */
  readonly landStorage: number;
  readonly baseWorkers: number;
  /** How many people want to live here, by town hall level. */
  readonly wanting: readonly number[];
  readonly buildings: Readonly<Record<CityKind, CityBuilding>>;
  /** The districts, in order; after the list each one costs `landStep` more than the one before. */
  readonly land: readonly CityLevel[];
  readonly landStep: Pick<CityLevel, 'stars' | 'wood' | 'stone' | 'minutes'>;
  /** Thank-yous in wood and stone, for things that used to pay stars outside the games. */
  readonly gifts: {
    readonly request: Readonly<Record<CityResource, number>> & { readonly perDay: number };
    readonly collection: Readonly<Record<CityResource, number>> & { readonly ids: readonly string[] };
    readonly birthday: Readonly<Record<CityResource, number>>;
    /** The daily wheel, clockwise: what a slice gives and its chance. */
    readonly wheel: readonly { readonly wood: number; readonly stone: number; readonly item: boolean; readonly weight: number }[];
  };
}

const HOUR = 60;
const at = (hall: number, stars: number, wood: number, stone: number, minutes: number, needs?: Partial<Record<CityKind, number>>): CityLevel => ({ stars: Math.round(stars), wood: Math.round(wood), stone: Math.round(stone), minutes: Math.round(minutes), hall, ...(needs ? { needs } : {}) });
/** A special building: three levels, each worth a little more production for the whole city. */
const special = (name: string, blurb: string, hall: number, stars: number, wood: number, stone: number, hours: number): CityBuilding => ({
  name,
  blurb,
  type: 'special',
  levels: [at(hall, stars, wood, stone, hours * HOUR), at(Math.min(5, hall + 1), Math.round(stars * 1.2), Math.round(wood * 1.3), Math.round(stone * 1.3), hours * 1.5 * HOUR), at(5, Math.round(stars * 1.5), Math.round(wood * 1.6), Math.round(stone * 1.6), hours * 2 * HOUR)],
  gives: [2, 3, 5],
});

/** A home: its people lend a hand all over the city. Each further one opens with a later town hall. */
const house = (name: string, hall: number, k: number, like?: CityKind): CityBuilding => ({
  name,
  blurb: 'יותר דיירים, ויותר ידיים למנסרה ולמחצבה',
  type: 'boost',
  ...(like ? { like } : {}),
  levels: [at(hall, 4 * k, 40 * k, 15 * k, 20 * k), at(Math.max(2, hall), 7 * k, 110 * k, 60 * k, 60 * k), at(Math.max(3, hall), 12 * k, 260 * k, 170 * k, 180 * k), at(4, 20 * k, 560 * k, 400 * k, 420 * k), at(5, 34 * k, 1000 * k, 740 * k, 720 * k)],
  gives: [3, 5, 8, 11, 15],
  people: [4, 8, 16, 36, 80],
  stages: ['בית קטן', 'בית', 'דופלקס', 'בניין', 'מגדל'],
});
/** The same producer again, dearer: a second one opens with the third town hall. */
const again = (b: CityBuilding, name: string, like: CityKind): CityBuilding => ({
  ...b,
  name,
  like,
  levels: b.levels.map((l, i) => at(Math.max(3, i + 1), Math.round(l.stars * 1.6) + 6, l.wood * 2 + 160, Math.round(l.stone * 1.6) + 110, l.minutes + 120)),
});

const BASE: Omit<CityConfig, 'buildings'> & { readonly buildings: Readonly<Record<Exclude<CityKind, 'house' | 'house2' | 'house3' | 'house4' | 'mill2' | 'quarry2'>, CityBuilding>> } = {
  version: 2,
  start: { wood: 60, stone: 30 },
  fillHours: 12,
  bonus: [
    { from: 1, percent: 15 },
    { from: 0.5, percent: 10 },
  ],
  baseStorage: 200,
  landStorage: 40,
  baseWorkers: 1,
  wanting: [6, 20, 52, 120, 260],
  buildings: {
    hall: {
      name: 'בית העירייה',
      blurb: 'הלב של העיר. כל רמה פותחת מבנים, שכונות ושדרוגים חדשים',
      type: 'hall',
      levels: [
        at(0, 0, 0, 0, 0),
        at(1, 18, 110, 60, 1 * HOUR, { mill: 1, quarry: 1, warehouse: 1, house: 1 }),
        at(2, 28, 340, 220, 6 * HOUR, { mill: 2, quarry: 2, warehouse: 2, builders: 1, house: 2 }),
        at(3, 55, 900, 640, 16 * HOUR, { mill: 3, quarry: 3, warehouse: 3, workshop: 2, house: 3 }),
        at(4, 105, 1850, 1350, 30 * HOUR, { mill: 4, quarry: 4, warehouse: 4, house: 4, house2: 3, market: 1 }),
      ],
    },
    mill: {
      name: 'המנסרה',
      blurb: 'מנסרת עצים בלי הפסקה, גם כשלא כאן',
      type: 'producer',
      makes: 'wood',
      levels: [at(1, 5, 20, 0, 1), at(1, 7, 60, 35, 30), at(2, 12, 200, 120, 3 * HOUR), at(3, 22, 520, 340, 8 * HOUR), at(4, 45, 1150, 800, 16 * HOUR)],
      gives: [10, 15, 22, 30, 40],
    },
    quarry: {
      name: 'המחצבה',
      blurb: 'חוצבת אבן ביום ובלילה',
      type: 'producer',
      makes: 'stone',
      levels: [at(1, 6, 30, 0, 5), at(1, 8, 80, 25, 45), at(2, 14, 240, 100, 3.5 * HOUR), at(3, 24, 600, 280, 9 * HOUR), at(4, 50, 1300, 680, 18 * HOUR)],
      gives: [6, 9, 13, 18, 24],
    },
    warehouse: {
      name: 'המחסן',
      blurb: 'ככל שהוא גדול יותר, יש מקום ליותר עץ ואבן',
      type: 'storage',
      levels: [at(1, 5, 50, 20, 10), at(1, 8, 120, 70, 1 * HOUR), at(2, 14, 360, 250, 4 * HOUR), at(3, 26, 880, 620, 10 * HOUR), at(4, 50, 1750, 1300, 20 * HOUR)],
      gives: [400, 700, 1200, 2000, 3200],
    },
    builders: {
      name: 'בית הבנאים',
      blurb: 'עוד פועל, ועוד בנייה באותו זמן',
      type: 'workers',
      levels: [at(2, 14, 120, 80, 1.5 * HOUR), at(4, 50, 1000, 720, 14 * HOUR)],
      gives: [2, 3],
    },
    workshop: {
      name: 'הסדנה',
      blurb: 'כלים טובים יותר למנסרה ולמחצבה',
      type: 'boost',
      levels: [at(2, 10, 140, 90, 2 * HOUR), at(2, 16, 300, 200, 4 * HOUR), at(3, 28, 680, 480, 9 * HOUR), at(4, 55, 1350, 950, 16 * HOUR)],
      gives: [5, 10, 16, 24],
    },
    market: {
      name: 'השוק',
      blurb: 'מחליפים עץ באבן, ואבן בעץ',
      type: 'market',
      levels: [at(3, 18, 360, 270, 5 * HOUR), at(3, 28, 640, 460, 8 * HOUR), at(4, 50, 1150, 850, 14 * HOUR)],
      gives: [80, 160, 280],
      rate: [0.6, 0.7, 0.8],
    },
    library: special('הספרייה', 'אלף סיפורים על המדף', 2, 12, 200, 130, 3),
    'clock-tower': special('מגדל השעון', 'תמיד בזמן', 3, 18, 380, 330, 5),
    museum: special('המוזיאון', 'כל ההישגים, השיאים והאוספים', 3, 24, 480, 400, 7),
    'tree-house': special('בית העץ', 'מקום סודי למעלה', 3, 20, 520, 200, 5),
    arcade: special('הארקייד', 'אורות, צלילים ומכונות משחק', 4, 36, 950, 720, 10),
    lighthouse: special('המגדלור', 'תמיד מוצא את הדרך הביתה', 4, 40, 850, 870, 12),
    observatory: special('מצפה הכוכבים', 'מכאן רואים כמה רחוק הגעת', 5, 70, 1450, 1300, 18),
    'hill-house': special('הבית על הגבעה', 'מהגבעה רואים את כל העיר', 5, 100, 1900, 1550, 24),
  },
  land: [at(2, 12, 180, 100, 2 * HOUR), at(3, 20, 380, 250, 5 * HOUR), at(3, 28, 540, 380, 8 * HOUR), at(4, 38, 850, 600, 12 * HOUR), at(4, 46, 1000, 740, 12 * HOUR), at(5, 56, 1250, 900, 14 * HOUR)],
  landStep: { stars: 8, wood: 70, stone: 50, minutes: 30 },
  gifts: {
    request: { wood: 12, stone: 8, perDay: 3 },
    collection: { wood: 80, stone: 60, ids: ['garden', 'street', 'beach', 'landmarks', 'rare', 'home', 'plush', 'hats'] },
    birthday: { wood: 150, stone: 150 },
    wheel: [
      { wood: 15, stone: 0, item: false, weight: 26 },
      { wood: 0, stone: 0, item: true, weight: 8 },
      { wood: 0, stone: 10, item: false, weight: 22 },
      { wood: 30, stone: 0, item: false, weight: 10 },
      { wood: 0, stone: 20, item: false, weight: 18 },
      { wood: 0, stone: 0, item: true, weight: 7 },
      { wood: 20, stone: 20, item: false, weight: 6 },
      { wood: 50, stone: 50, item: false, weight: 3 },
    ],
  },
};

/** Several alike, added to the rest. A building's id never changes: it is in people's saves. */
export const CITY: CityConfig = {
  ...BASE,
  buildings: {
    ...BASE.buildings,
    house: house('בית משפחת לוי', 1, 1),
    house2: house('בית משפחת כהן', 2, 1.4, 'house'),
    house3: house('בית משפחת מזרחי', 3, 1.8, 'house'),
    house4: house('בית משפחת פרץ', 4, 2.2, 'house'),
    mill2: again(BASE.buildings.mill, 'מנסרה שנייה', 'mill'),
    quarry2: again(BASE.buildings.quarry, 'מחצבה שנייה', 'quarry'),
  },
};

export const CITY_KINDS = Object.keys(CITY.buildings) as readonly CityKind[];
export const isCityKind = (id: string): id is CityKind => id in CITY.buildings;