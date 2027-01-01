import { localDay } from '@krazy/game-sdk';
import type { LeagueWeek } from './league';
import { MASTERY } from './mastery';
import { readStory, STATIONS, STORY } from './story';
import { TOURER_FROM } from './claw';
import { STORY_SERIES } from './krazyks';
import { SET_DOLL_AT, SET_DOLL_LEVEL, SETS, SIGN_PRICE } from './sets';
import { GROUPS } from './tour';

/*
 * The dolls: each stands for something the player did, and none can be bought, given or lost.
 * They are worked out from the games themselves, with the day each was earned, so there is
 * nothing to save and nothing that could disagree between two phones.
 */
export type DollSkill = 'clean' | 'hard' | 'streak' | 'daily' | 'duel' | 'wide';
export interface Doll {
  /** "game:zip", "story:0", "skill:clean", "league:2027-01", "season:2027-01" */
  readonly id: string;
  readonly kind: 'game' | 'story' | 'skill' | 'league' | 'season' | 'set';
  /** 1 to 4: plain, silver, gold, Krazy. A story doll has one look. 0: not earned yet. */
  readonly tier: number;
  readonly at: number;
  readonly game?: string;
  readonly chapter?: number;
  readonly skill?: DollSkill;
  readonly set?: string;
  /** A month's best week: when it began, the league, and the place among friends if there were any. */
  readonly week?: { readonly key: string; readonly league: number; readonly place: number | null; readonly of: number };
  /** What it counts, now, and what the next look takes; null when there is none. */
  readonly n: number;
  readonly next: number | null;
}
export const DOLL_TIER = ['', 'רגילה', 'כסף', 'זהב', 'Krazy'] as const;
export interface SkillDoll {
  readonly id: DollSkill;
  readonly name: string;
  readonly icon: string;
  readonly at: readonly [number, number, number, number];
  readonly line: (n: number) => string;
}
export const SKILL_DOLLS: readonly SkillDoll[] = [
  { id: 'clean', name: 'דיוק', icon: '🎯', at: [5, 25, 100, 300], line: (n) => `${n} פתרונות בלי טעות ובלי רמז, מרמה מאתגרת ומעלה` },
  { id: 'hard', name: 'הפסגה', icon: '⛰️', at: [1, 10, 40, 120], line: (n) => (n === 1 ? 'פתרון ראשון ברמת Krazy' : `${n} פתרונות ברמת Krazy`) },
  { id: 'streak', name: 'התמדה', icon: '🔥', at: [7, 30, 100, 365], line: (n) => `${n} ימים שונים עם משחק` },
  { id: 'daily', name: 'האתגר היומי', icon: '📅', at: [3, 15, 50, 150], line: (n) => `${n} ימים עם כל שלושת האתגרים` },
  { id: 'duel', name: 'קרבות', icon: '⚔️', at: [1, 10, 50, 150], line: (n) => (n === 1 ? 'ניצחון ראשון מול חבר' : `${n} ניצחונות מול חברים`) },
  { id: 'wide', name: 'סקרנות', icon: '🧭', at: [5, 12, 20, 28], line: (n) => `${n} משחקים שונים נפתרו` },
];
export interface DollInput {
  readonly results: readonly { readonly gameId: string; readonly seed: string; readonly difficulty: number; readonly stars?: number; readonly finishedAt: number; readonly result: { readonly solved: boolean; readonly mistakes?: number; readonly hintsUsed?: number } }[];
  readonly duels: readonly { readonly at: number; readonly won: boolean }[];
  /** Stations passed in each chapter; one that was skipped counts. */
  readonly passed: readonly number[];
  readonly weeks?: readonly LeagueWeek[];
  readonly places?: Readonly<Record<string, readonly [number, number]>>;
  /** Cups of the online seasons: "season:2027-01:3", with when each was given. */
  readonly cups?: readonly { readonly id: string; readonly at: number }[];
}
/** Every doll earned, the newest first. */
export const dollsOf = (x: DollInput): readonly Doll[] => allDolls(x, []).filter((d) => d.tier > 0).sort((a, b) => b.at - a.at);
/**
 * And those still to earn, at tier 0: with what they ask for and how far along it is. `games`:
 * the ones there are; `month`: the one that is on, for its league doll.
 */
export function allDolls({ results, duels, passed, weeks = [], places = {}, cups = [] }: DollInput, games_: readonly string[], month?: string): readonly Doll[] {
  const won = results.filter((r) => r.result.solved).sort((a, b) => a.finishedAt - b.finishedAt), out: Doll[] = [];
  const climb = (points: readonly { readonly at: number; readonly n: number }[], steps: readonly number[]) => {
    let n = 0, tier = 0, at = 0;
    for (const p of points) {
      n += p.n;
      while (tier < steps.length && n >= steps[tier]!) tier++, (at = p.at);
    }
    return { n, tier, at, next: steps[tier] ?? null };
  };
  const games = new Map<string, { at: number; n: number }[]>();
  for (const r of won) games.set(r.gameId, [...(games.get(r.gameId) ?? []), { at: r.finishedAt, n: r.stars ?? 0 }]);
  for (const game of new Set([...games_, ...games.keys()])) {
    const c = climb(games.get(game) ?? [], MASTERY.map((m) => m.at));
    out.push({ id: `game:${game}`, kind: 'game', game, ...c });
  }
  passed.forEach((n, chapter) => {
    const at = results.reduce((t, r) => (r.seed.startsWith('story:') && readStory(r.seed)?.chapter === chapter ? Math.max(t, r.finishedAt) : t), 0);
    out.push({ id: `story:${chapter}`, kind: 'story', chapter, tier: n < STATIONS ? 0 : 1, at, n, next: n < STATIONS ? STATIONS : null });
  });
  const first = (key: (r: (typeof won)[number]) => string | null) => {
    const seen = new Set<string>();
    return won.flatMap((r) => {
      const k = key(r);
      return k === null || seen.has(k) ? [] : (seen.add(k), [{ at: r.finishedAt, n: 1 }]);
    });
  };
  const perDay = new Map<string, Set<string>>();
  const daily = won.flatMap((r) => {
    if (!r.seed.startsWith('daily:')) return [];
    const day = r.seed.split(':')[1]!, had = perDay.get(day) ?? new Set<string>();
    const was = had.size;
    perDay.set(day, had.add(r.gameId));
    return was === 2 && had.size === 3 ? [{ at: r.finishedAt, n: 1 }] : [];
  });
  const counts: Readonly<Record<DollSkill, readonly { at: number; n: number }[]>> = {
    clean: won.filter((r) => r.difficulty >= 3 && !r.result.mistakes && !r.result.hintsUsed).map((r) => ({ at: r.finishedAt, n: 1 })),
    hard: won.filter((r) => r.difficulty >= 5).map((r) => ({ at: r.finishedAt, n: 1 })),
    streak: first((r) => localDay(new Date(r.finishedAt))),
    daily,
    duel: duels.filter((d) => d.won).map((d) => ({ at: d.at, n: 1 })).sort((a, b) => a.at - b.at),
    wide: first((r) => r.gameId),
  };
  for (const s of SKILL_DOLLS) {
    const c = climb(counts[s.id], s.at);
    out.push({ id: `skill:${s.id}`, kind: 'skill', skill: s.id, ...c });
  }
  for (const s of SETS) {
    const games_ = GROUPS.find((g) => g.id === s.group)!.games as readonly string[];
    out.push({ id: `set:${s.id}`, kind: 'set', set: s.id, ...climb(won.filter((r) => r.difficulty >= SET_DOLL_LEVEL && games_.includes(r.gameId)).map((r) => ({ at: r.finishedAt, n: 1 })), SET_DOLL_AT) });
  }
  // One for each month: its best week, from the silver league up or in first place among three or more.
  const months = new Map<string, Doll>();
  for (const w of weeks) {
    const [place, of] = places[w.key] ?? [null, 0], league = Math.max(w.league, w.to);
    if (league < 1 && !(place === 1 && of > 2)) continue;
    const month = w.key.slice(0, 7), had = months.get(month)?.week, better = !had || league > had.league || (league === had.league && (place ?? 99) < (had.place ?? 99));
    if (better) months.set(month, { id: `league:${month}`, kind: 'league', tier: Math.max(1, Math.min(4, league)), at: new Date(`${w.key}T12:00`).getTime() + 6 * 86_400_000, week: { key: w.key, league, place, of }, n: w.heat, next: null });
  }
  if (month && !months.has(month)) out.push({ id: `league:${month}`, kind: 'league', tier: 0, at: 0, week: { key: `${month}-01`, league: 1, place: null, of: 0 }, n: 0, next: null });
  out.push(...months.values());
  for (const c of cups) {
    const [, month = '', cup = ''] = /^season:(\d{4}-\d\d):([1-4])$/.exec(c.id) ?? [];
    if (cup) out.push({ id: `season:${month}`, kind: 'season', tier: Number(cup), at: c.at, week: { key: `${month}-15`, league: Number(cup), place: null, of: 0 }, n: 0, next: null });
  }
  return out;
}
/** Whoever told a chapter is the one on its doll. */
export const storyDoll = (chapter: number) => ({ series: STORY_SERIES, i: TOURER_FROM + chapter, name: STORY[chapter]!.name });

/* ---------- a player's own arcade ---------- */

/** Things to stand in it, one of each. `w`: tiles. */
export interface Decor {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly w: number;
  /** Lies on the floor and is walked over. */
  readonly flat?: boolean;
}
export const DECOR: readonly Decor[] = [
  { id: 'rug', name: 'שטיח עגול', price: 500, w: 4, flat: true },
  { id: 'stool', name: 'שרפרף', price: 400, w: 1 },
  { id: 'fern', name: 'עציץ', price: 600, w: 1 },
  { id: 'lava', name: 'מנורת לבה', price: 1_200, w: 1 },
  { id: 'popcorn', name: 'עגלת פופקורן', price: 1_800, w: 2 },
  { id: 'soda', name: 'מכונת שתייה', price: 2_200, w: 2 },
  { id: 'sofa', name: 'ספה', price: 2_500, w: 3 },
  { id: 'jukebox', name: 'ג׳וקבוקס', price: 4_000, w: 2 },
  { id: 'tank', name: 'אקווריום', price: 5_000, w: 3 },
  { id: 'statue', name: 'פסל זהב', price: 9_000, w: 1 },
  // One of each set.
  { id: 'lantern', name: 'פנס אבן', price: 2_400, w: 1 },
  { id: 'chest', name: 'תיבת אוצר', price: 3_200, w: 2 },
  { id: 'cauldron', name: 'קדרת שיקויים', price: 3_600, w: 2 },
  { id: 'rocket', name: 'טיל', price: 4_800, w: 2 },
  { id: 'mirror', name: 'כדור דיסקו', price: 4_400, w: 2 },
  { id: 'throne', name: 'כס מלכות', price: 7_500, w: 2 },
];
export interface Finish {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  /** Opens with a whole set, and is never sold. */
  readonly set?: string;
}
export const ROOM_FLOORS: readonly Finish[] = [
  { id: 'carpet', name: 'שטיח ארקייד', price: 0 },
  { id: 'wood', name: 'פרקט', price: 1_500 },
  { id: 'checker', name: 'משבצות', price: 2_000 },
  { id: 'space', name: 'חלל', price: 4_000 },
  { id: 'candy', name: 'סוכריות', price: 4_000 },
];
export const ROOM_WALLS: readonly Finish[] = [
  { id: 'purple', name: 'סגול', price: 0 },
  { id: 'brick', name: 'לבנים', price: 1_500 },
  { id: 'teal', name: 'טורקיז', price: 1_500 },
  { id: 'night', name: 'שמי לילה', price: 3_000 },
  { id: 'gold', name: 'זהב', price: 6_000 },
];
/** What the room is lit by. In the dark ones the machines light it themselves. */
export const ROOM_LIGHTS: readonly Finish[] = [
  { id: 'day', name: 'אור מלא', price: 0 },
  { id: 'dusk', name: 'לילה', price: 2_500 },
  { id: 'warm', name: 'שקיעה', price: 2_500 },
  { id: 'disco', name: 'דיסקו', price: 6_000 },
  ...SETS.map((s) => ({ id: s.id, name: `אור ${s.name}`, price: 0, set: s.id })),
];
/** What goes round the name on the sign. */
export const ROOM_SIGNS: readonly Finish[] = [{ id: 'plain', name: 'פשוט', price: 0 }, ...SETS.map((s) => ({ id: s.id, name: s.name, price: SIGN_PRICE }))];
export type GoodKind = 'item' | 'floor' | 'wall' | 'light' | 'sign';
export const NEONS: readonly string[] = ['#ff5ca8', '#5ce1e6', '#ffd23f', '#5fd38d', '#b06bff'];
export const roomItem = (kind: GoodKind, id: string) => `room:${kind}:${id}`;
/** Everything that can be got for the room, and the record that says it is owned. */
export interface RoomGood { readonly kind: GoodKind; readonly id: string; readonly name: string; readonly price: number }
export const ROOM_GOODS: readonly RoomGood[] = ([['item', DECOR], ['light', ROOM_LIGHTS], ['floor', ROOM_FLOORS], ['wall', ROOM_WALLS], ['sign', ROOM_SIGNS]] as const).flatMap(([kind, all]) => all.filter((x) => x.price > 0).map(({ id, name, price }) => ({ kind, id, name, price }))).sort((a, b) => a.price - b.price);
/** At the counter, in tickets. */
export const goodTickets = (g: Pick<RoomGood, 'price'>) => Math.ceil(g.price / 125) * 5;
export const goodRarity = (g: Pick<RoomGood, 'price'>): 'common' | 'rare' | 'epic' | 'legendary' => (g.price <= 1_200 ? 'common' : g.price <= 2_500 ? 'rare' : g.price <= 5_000 ? 'epic' : 'legendary');
/** One capsule in so many holds something for the arcade and not to wear. */
export const GOOD_IN = 4;
/** A piece of a rarity for the room, that is not owned yet; null when there is none. */
export function drawGood(rarity: ReturnType<typeof goodRarity>, owned: ReadonlySet<string>, rand: () => number): RoomGood | null {
  const pool = ROOM_GOODS.filter((g) => goodRarity(g) === rarity && !owned.has(roomItem(g.kind, g.id)));
  return pool[Math.floor(rand() * pool.length)] ?? null;
}
/** Games with a machine of their own: those with a badge. */
export const MACHINE_AT = MASTERY[0]!.at;
