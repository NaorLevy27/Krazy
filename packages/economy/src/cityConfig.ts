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
  readonly seconds: number;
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
  /** A producer: how much waits in it before it stops, by level. */
  readonly holds?: readonly number[];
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
  /** Extra for collecting from a fuller building, percent; the first that fits. None now: coming early is never worse. */
  readonly bonus: readonly { readonly from: number; readonly percent: number }[];
  /** Room every opened district adds. */
  readonly landStorage: number;
  readonly baseWorkers: number;
  /** How many people want to live here, by town hall level. */
  readonly wanting: readonly number[];
  readonly buildings: Readonly<Record<CityKind, CityBuilding>>;
  /** The districts, in order; after the list each one costs `landStep` more than the one before. */
  readonly land: readonly CityLevel[];
  readonly landStep: Pick<CityLevel, 'stars' | 'wood' | 'stone' | 'seconds'>;
  /** Thank-yous in wood and stone, for things that used to pay stars outside the games. */
  readonly gifts: {
    readonly request: Readonly<Record<CityResource, number>> & { readonly perDay: number };
    readonly collection: Readonly<Record<CityResource, number>> & { readonly ids: readonly string[] };
    readonly birthday: Readonly<Record<CityResource, number>>;
    /** The daily wheel, clockwise: what a slice gives and its chance. */
    readonly wheel: readonly { readonly wood: number; readonly stone: number; readonly item: boolean; readonly weight: number }[];
  };
}

const MIN = 60;
const HOUR = 60 * MIN;
const at = (hall: number, stars: number, wood: number, stone: number, seconds: number, needs?: Partial<Record<CityKind, number>>): CityLevel => ({ stars: Math.round(stars), wood: Math.round(wood), stone: Math.round(stone), seconds: Math.round(seconds), hall, ...(needs ? { needs } : {}) });

/*
 * The pace is that of the first five town halls of the well-known village builders: seconds at
 * the first, hours only at the fifth; two hundred an hour from a first mill, full in five hours.
 * Mills, quarries, the warehouse and the town hall carry those numbers as they are. The rest is
 * written in small units here and grows by the hall it needs: materials times MATTER, time times PACE.
 */
const MATTER = [8, 12, 25, 40, 60] as const;
const PACE = [0.025, 0.08, 0.17, 0.28, 0.33] as const;
const nice = (n: number) => {
  const step = n >= 10_000 ? 500 : n >= 1000 ? 50 : 10;
  return Math.round(n / step) * step;
};
/** `minutes` before the pace is applied. */
const grown = (hall: number, stars: number, wood: number, stone: number, minutes: number): CityLevel => {
  const secs = minutes * MIN * PACE[hall - 1]!;
  return at(hall, stars, nice(wood * MATTER[hall - 1]!), nice(stone * MATTER[hall - 1]!), secs >= 10 * MIN ? Math.round(secs / (5 * MIN)) * 5 * MIN : secs >= MIN ? Math.round(secs / MIN) * MIN : secs);
};

/** Ten levels, two for each town hall. A mill is paid for in stone and a quarry in wood. */
const MADE = [200, 400, 600, 800, 1000, 1300, 1600, 1900, 2200, 2800] as const;
const HELD = [1000, 2000, 3000, 5000, 10_000, 20_000, 30_000, 50_000, 75_000, 100_000] as const;
const PAID = [150, 300, 700, 1400, 3000, 7000, 14_000, 28_000, 56_000, 75_000] as const;
const TOOK = [5, 15, MIN, 2 * MIN, 5 * MIN, 15 * MIN, 30 * MIN, HOUR, 1.5 * HOUR, 2 * HOUR] as const;
const producer = (name: string, blurb: string, makes: CityResource, stars: readonly number[], from = 1, like?: CityKind): CityBuilding => ({
  name,
  blurb,
  type: 'producer',
  ...(like ? { like } : {}),
  makes,
  levels: PAID.map((p, i) => at(Math.max(from, Math.ceil((i + 1) / 2)), stars[i]!, makes === 'stone' ? p : 0, makes === 'wood' ? p : 0, TOOK[i]!)),
  gives: MADE,
  holds: HELD,
});
const MILL_STARS = [2, 2, 3, 4, 8, 10, 12, 14, 17, 20] as const;
const QUARRY_STARS = [2, 2, 3, 4, 8, 10, 12, 15, 18, 20] as const;

/** A special building: three levels, each worth a little more production for the whole city. */
const special = (name: string, blurb: string, hall: number, stars: number, wood: number, stone: number, hours: number): CityBuilding => ({
  name,
  blurb,
  type: 'special',
  levels: [grown(hall, stars, wood, stone, hours * 60), grown(Math.min(5, hall + 1), stars * 1.2, wood * 1.3, stone * 1.3, hours * 90), grown(5, stars * 1.5, wood * 1.6, stone * 1.6, hours * 120)],
  gives: [2, 3, 5],
});

/** A home: its people lend a hand all over the city. Each further one opens with a later town hall. */
const house = (name: string, hall: number, k: number, like?: CityKind): CityBuilding => ({
  name,
  blurb: 'יותר דיירים, ויותר ידיים למנסרה ולמחצבה',
  type: 'boost',
  ...(like ? { like } : {}),
  levels: [grown(hall, 4 * k, 40 * k, 15 * k, 20 * k), grown(Math.max(2, hall), 7 * k, 110 * k, 60 * k, 60 * k), grown(Math.max(3, hall), 12 * k, 260 * k, 170 * k, 180 * k), grown(4, 20 * k, 560 * k, 400 * k, 420 * k), grown(5, 34 * k, 1000 * k, 740 * k, 720 * k)],
  gives: [3, 5, 8, 11, 15],
  people: [4, 8, 16, 36, 80],
  stages: ['בית קטן', 'בית', 'דופלקס', 'בניין', 'מגדל'],
});

const STORE_PAID = [300, 750, 1500, 3000, 6000, 12_000, 25_000, 50_000, 100_000] as const;
const STORE_TOOK = [10, 2 * MIN, 5 * MIN, 15 * MIN, 30 * MIN, HOUR, 2 * HOUR, 3 * HOUR, 4 * HOUR] as const;
const STORE_HALL = [1, 2, 2, 3, 3, 3, 4, 4, 5] as const;
const STORE_STARS = [3, 3, 4, 8, 10, 12, 15, 18, 22] as const;

const BASE: Omit<CityConfig, 'buildings'> & { readonly buildings: Readonly<Record<Exclude<CityKind, 'house' | 'house2' | 'house3' | 'house4' | 'mill2' | 'quarry2'>, CityBuilding>> } = {
  version: 3,
  start: { wood: 750, stone: 750 },
  bonus: [],
  landStorage: 1000,
  baseWorkers: 1,
  wanting: [6, 20, 52, 120, 260],
  buildings: {
    hall: {
      name: 'בית העירייה',
      blurb: 'הלב של העיר. כל רמה פותחת מבנים, שכונות ושדרוגים חדשים',
      type: 'hall',
      levels: [
        at(0, 0, 0, 0, 0),
        at(1, 18, 1000, 0, 10, { mill: 2, quarry: 2, warehouse: 1, house: 1 }),
        at(2, 26, 4000, 0, 30 * MIN, { mill: 4, quarry: 4, warehouse: 3, builders: 1, house: 2 }),
        at(3, 55, 25_000, 0, 3 * HOUR, { mill: 6, quarry: 6, warehouse: 6, workshop: 2, house: 3 }),
        at(4, 105, 150_000, 0, 6 * HOUR, { mill: 8, quarry: 8, warehouse: 8, house: 4, house2: 3, market: 1 }),
      ],
      // Room of its own for each resource; the warehouse adds to it.
      gives: [1000, 2500, 10_000, 50_000, 100_000],
    },
    mill: producer('המנסרה', 'מנסרת עצים בלי הפסקה, גם כשלא כאן', 'wood', MILL_STARS),
    quarry: producer('המחצבה', 'חוצבת אבן ביום ובלילה', 'stone', QUARRY_STARS),
    warehouse: {
      name: 'המחסן',
      blurb: 'ככל שהוא גדול יותר, יש מקום ליותר עץ ואבן',
      type: 'storage',
      levels: STORE_PAID.map((p, i) => at(STORE_HALL[i]!, STORE_STARS[i]!, p, p, STORE_TOOK[i]!)),
      gives: [1500, 3000, 6000, 12_000, 25_000, 45_000, 100_000, 225_000, 450_000],
    },
    builders: {
      name: 'בית הבנאים',
      blurb: 'עוד פועל, ועוד בנייה באותו זמן',
      type: 'workers',
      levels: [grown(2, 14, 120, 80, 1.5 * 60), grown(4, 50, 1000, 720, 14 * 60)],
      gives: [2, 3],
    },
    workshop: {
      name: 'הסדנה',
      blurb: 'כלים טובים יותר למנסרה ולמחצבה',
      type: 'boost',
      levels: [grown(2, 10, 140, 90, 2 * 60), grown(2, 16, 300, 200, 4 * 60), grown(3, 28, 680, 480, 9 * 60), grown(4, 55, 1350, 950, 16 * 60)],
      gives: [5, 10, 16, 24],
    },
    market: {
      name: 'השוק',
      blurb: 'מחליפים עץ באבן, ואבן בעץ',
      type: 'market',
      levels: [grown(3, 18, 360, 270, 5 * 60), grown(3, 28, 640, 460, 8 * 60), grown(4, 50, 1150, 850, 14 * 60)],
      gives: [4000, 10_000, 30_000],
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
  land: [grown(2, 12, 180, 100, 2 * 60), grown(3, 20, 380, 250, 5 * 60), grown(3, 28, 540, 380, 8 * 60), grown(4, 38, 850, 600, 12 * 60), grown(4, 46, 1000, 740, 12 * 60), grown(5, 56, 1250, 900, 14 * 60)],
  landStep: { stars: 8, wood: 4000, stone: 3000, seconds: 10 * MIN },
  gifts: {
    request: { wood: 240, stone: 160, perDay: 3 },
    collection: { wood: 1600, stone: 1200, ids: ['garden', 'street', 'beach', 'landmarks', 'rare', 'home', 'plush', 'hats'] },
    birthday: { wood: 3000, stone: 3000 },
    wheel: [
      { wood: 300, stone: 0, item: false, weight: 26 },
      { wood: 0, stone: 0, item: true, weight: 8 },
      { wood: 0, stone: 200, item: false, weight: 22 },
      { wood: 600, stone: 0, item: false, weight: 10 },
      { wood: 0, stone: 400, item: false, weight: 18 },
      { wood: 0, stone: 0, item: true, weight: 7 },
      { wood: 400, stone: 400, item: false, weight: 6 },
      { wood: 1000, stone: 1000, item: false, weight: 3 },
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
    mill2: producer('מנסרה שנייה', BASE.buildings.mill.blurb, 'wood', MILL_STARS, 2, 'mill'),
    quarry2: producer('מחצבה שנייה', BASE.buildings.quarry.blurb, 'stone', QUARRY_STARS, 2, 'quarry'),
  },
};

export const CITY_KINDS = Object.keys(CITY.buildings) as readonly CityKind[];
export const isCityKind = (id: string): id is CityKind => id in CITY.buildings;

/** Which of its five looks a building has at a level: those with more levels than looks change with the town hall they need. */
export const tierOf = (kind: string, level: number): number => {
  const levels = isCityKind(kind) ? CITY.buildings[kind].levels : [];
  return levels.length > 5 ? (levels[Math.max(1, level) - 1]?.hall ?? 5) : level;
};
