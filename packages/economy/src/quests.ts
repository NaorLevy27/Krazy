import { UPGRADE_PREFIX } from './upgrades';
import { itemById, kindOf } from './world';

/*
 * Quests that send her back to the puzzles. Three kinds:
 *  - city projects (the mayor's), one after another, each mixing puzzles and a little city work;
 *  - milestones, one chain per resident, puzzles only: never a purchase;
 *  - weekly projects, fresh each week, puzzles only.
 * Progress counts from when a quest opened (weekly: from the week's start), from what is
 * already stored. Nothing expires badly: a missed week is just a new week.
 */

export type QuestKind = 'project' | 'milestone' | 'weekly';

export interface QuestResult {
  readonly gameId: string;
  readonly category: string;
  readonly solved: boolean;
  readonly stars: number;
  readonly difficulty: number;
  readonly at: number;
}

export interface QuestPurchase {
  readonly itemId: string;
  readonly at: number;
}

export type Goal =
  | { readonly type: 'solve'; readonly count: number; readonly games?: readonly string[]; readonly category?: string; readonly minDifficulty?: number }
  | { readonly type: 'earn'; readonly stars: number }
  | { readonly type: 'categories'; readonly count: number }
  | { readonly type: 'decorate'; readonly count: number }
  | { readonly type: 'upgrade'; readonly count: number };

export interface Quest {
  readonly id: string;
  readonly kind: QuestKind;
  readonly npc: 'maya' | 'alon' | 'max' | 'leo' | 'lily';
  readonly title: string;
  readonly goals: readonly Goal[];
  readonly reward: number;
  /** A thing to give on top of the stars. */
  readonly gift?: string;
  /** Shown only after this quest is claimed. */
  readonly after?: string;
}

const QUICK = ['glance', 'sequence', 'pairs', 'trivia', 'dartle', 'magnitudle'];

export const QUESTS: readonly Quest[] = [
  // The mayor's city projects, in order.
  { id: 'p1', kind: 'project', npc: 'maya', title: 'כיכר יפה במרכז', goals: [{ type: 'solve', count: 5 }, { type: 'decorate', count: 2 }], reward: 15, gift: 'fountain' },
  { id: 'p2', kind: 'project', npc: 'maya', title: 'רחוב מואר', goals: [{ type: 'earn', stars: 60 }, { type: 'upgrade', count: 1 }], reward: 25, gift: 'lamp', after: 'p1' },
  { id: 'p3', kind: 'project', npc: 'maya', title: 'עיר של תרבות', goals: [{ type: 'categories', count: 4 }, { type: 'solve', count: 12 }], reward: 40, gift: 'statue', after: 'p2' },
  { id: 'p4', kind: 'project', npc: 'maya', title: 'פארק שעשועים', goals: [{ type: 'earn', stars: 150 }, { type: 'upgrade', count: 3 }, { type: 'decorate', count: 4 }], reward: 60, gift: 'carousel', after: 'p3' },
  { id: 'p5', kind: 'project', npc: 'maya', title: 'ערב מוזיקה', goals: [{ type: 'solve', count: 20, minDifficulty: 3 }, { type: 'categories', count: 5 }], reward: 80, gift: 'gazebo', after: 'p4' },
  // Milestones: puzzles only, three steps each.
  ...[3, 8, 15].flatMap((n, i): Quest[] => [
    { id: `cw${i}`, kind: 'milestone', npc: 'alon', title: `${n} תשחצים`, goals: [{ type: 'solve', count: n, games: ['crossword', 'english-crossword'] }], reward: [15, 25, 40][i]!, after: i ? `cw${i - 1}` : undefined },
    { id: `cn${i}`, kind: 'milestone', npc: 'leo', title: `${n} לוחות קשרים`, goals: [{ type: 'solve', count: n, games: ['connections'] }], reward: [15, 25, 40][i]!, after: i ? `cn${i - 1}` : undefined },
    { id: `qk${i}`, kind: 'milestone', npc: 'max', title: `${n + 2} משחקים קצרים`, goals: [{ type: 'solve', count: n + 2, games: QUICK }], reward: [10, 20, 30][i]!, after: i ? `qk${i - 1}` : undefined },
    { id: `wd${i}`, kind: 'milestone', npc: 'lily', title: `${n + 2} משחקי מילים`, goals: [{ type: 'solve', count: n + 2, category: 'words' }], reward: [15, 25, 40][i]!, after: i ? `wd${i - 1}` : undefined },
  ]),
  // Weekly projects.
  { id: 'w-cats', kind: 'weekly', npc: 'maya', title: 'ארבע קטגוריות השבוע', goals: [{ type: 'categories', count: 4 }], reward: 20 },
  { id: 'w-earn', kind: 'weekly', npc: 'alon', title: '100 כוכבים מפאזלים השבוע', goals: [{ type: 'earn', stars: 100 }], reward: 25 },
  { id: 'w-think', kind: 'weekly', npc: 'leo', title: 'חמישה פאזלים של היגיון השבוע', goals: [{ type: 'solve', count: 5, category: 'logic' }], reward: 20 },
  { id: 'w-words', kind: 'weekly', npc: 'lily', title: 'חמישה משחקי מילים השבוע', goals: [{ type: 'solve', count: 5, category: 'words' }], reward: 20 },
  { id: 'w-hard', kind: 'weekly', npc: 'max', title: 'שני פאזלים קשים השבוע', goals: [{ type: 'solve', count: 2, minDifficulty: 4 }], reward: 20 },
];

/** Monday 00:00 local of the week holding `at`, and its key. */
export function weekOf(at: number): { start: number; key: string } {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  const back = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - back);
  return { start: d.getTime(), key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
}

/** The id a quest is claimed under: weekly ones once per week. */
export const claimId = (q: Quest, now: number) => (q.kind === 'weekly' ? `quest:${q.id}:${weekOf(now).key}` : `quest:${q.id}`);

export interface GoalProgress {
  readonly goal: Goal;
  readonly value: number;
  readonly target: number;
}

export interface QuestStatus {
  readonly quest: Quest;
  readonly progress: readonly GoalProgress[];
  readonly done: boolean;
  readonly claimed: boolean;
}

const target = (g: Goal) => (g.type === 'earn' ? g.stars : g.count);

function measure(g: Goal, results: readonly QuestResult[], purchases: readonly QuestPurchase[], since: number): number {
  const solved = results.filter((r) => r.solved && r.at >= since);
  switch (g.type) {
    case 'solve':
      return solved.filter((r) => (!g.games || g.games.includes(r.gameId)) && (!g.category || r.category === g.category) && (!g.minDifficulty || r.difficulty >= g.minDifficulty)).length;
    case 'earn':
      return solved.reduce((n, r) => n + r.stars, 0);
    case 'categories':
      return new Set(solved.map((r) => r.category)).size;
    case 'decorate':
      return purchases.filter((p) => {
        if (p.at < since) return false;
        const item = itemById(p.itemId);
        return !!item && !item.flat && (kindOf(item) === 'decor' || kindOf(item) === 'nature');
      }).length;
    case 'upgrade':
      return purchases.filter((p) => p.at >= since && p.itemId.startsWith(UPGRADE_PREFIX)).length;
  }
}

/**
 * Every open quest with its progress. `claimed` holds paid quest ids; `started` when each
 * quest opened (missing = it opens now, so the caller should save `now` for it).
 */
export function questBoard(results: readonly QuestResult[], purchases: readonly QuestPurchase[], claimed: ReadonlySet<string>, started: Readonly<Record<string, number>>, now: number): QuestStatus[] {
  const week = weekOf(now);
  const out: QuestStatus[] = [];
  for (const q of QUESTS) {
    if (q.kind !== 'weekly' && claimed.has(claimId(q, now))) continue;
    if (q.after && !claimed.has(`quest:${q.after}`)) continue;
    // Only the first open project and the first open step of each chain show.
    if (q.kind === 'project' && out.some((s) => s.quest.kind === 'project')) continue;
    const since = q.kind === 'weekly' ? week.start : started[q.id] ?? now;
    const progress = q.goals.map((g) => ({ goal: g, value: Math.min(target(g), measure(g, results, purchases, since)), target: target(g) }));
    const done = progress.every((p) => p.value >= p.target);
    out.push({ quest: q, progress, done, claimed: claimed.has(claimId(q, now)) });
  }
  return out;
}

export function goalText(g: Goal): string {
  switch (g.type) {
    case 'solve': {
      const what = g.games?.includes('connections') ? 'לוחות קשרים' : g.games?.includes('crossword') ? 'תשחצים' : g.games ? 'משחקים קצרים' : g.category === 'words' ? 'משחקי מילים' : 'פאזלים';
      return `לפתור ${g.count} ${what}${g.minDifficulty ? (g.minDifficulty >= 4 ? ' ברמה קשה ומעלה' : ' ברמה מאתגר ומעלה') : ''}`;
    }
    case 'earn':
      return `להרוויח ${g.stars} ★ מפאזלים`;
    case 'categories':
      return `לפתור פאזלים מ־${g.count} קטגוריות שונות`;
    case 'decorate':
      return `להוסיף ${g.count} קישוטים או צמחים לעיר`;
    case 'upgrade':
      return `לשדרג ${g.count === 1 ? 'בניין אחד' : `${g.count} בניינים`}`;
  }
}
