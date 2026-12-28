import { DIFFICULTY_MULTIPLIER } from './stars';
import { FINALE, itemById } from './world';

/*
 * Names may hold "[feminine|masculine]" forms; the app picks one for the player.
 *
 * Achievements: worked out from what is already stored (results and purchases), so there is
 * nothing extra to save and nothing to fall out of sync. Each has a goal and current progress.
 */

export interface AchievementResult {
  readonly gameId: string;
  readonly seed: string;
  readonly difficulty: number;
  readonly stars: number;
  readonly finishedAt: number;
  readonly result: {
    readonly solved: boolean;
    readonly timeMs: number;
    readonly mistakes?: number;
    readonly hintsUsed?: number;
    readonly attempts?: number;
  };
}

export interface AchievementPurchase {
  readonly itemId: string;
  readonly at: number;
}

export interface AchievementContext {
  readonly results: readonly AchievementResult[];
  readonly purchases: readonly AchievementPurchase[];
  /** How many games exist, for "played them all". */
  readonly gameCount: number;
  readonly streak: number;
}

export interface Achievement {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: string;
  readonly goal: number;
  progress(ctx: AchievementContext): number;
}

const solved = (ctx: AchievementContext) => ctx.results.filter((r) => r.result.solved);
const of = (ctx: AchievementContext, gameId: string) => solved(ctx).filter((r) => r.gameId === gameId);
const hour = (r: AchievementResult) => new Date(r.finishedAt).getHours();

/** Days on which at least three daily puzzles were solved. */
function fullDays(ctx: AchievementContext): number {
  const perDay = new Map<string, Set<string>>();
  for (const r of solved(ctx)) {
    if (!r.seed.startsWith('daily:')) continue;
    const day = r.seed.split(':')[1]!;
    perDay.set(day, (perDay.get(day) ?? new Set()).add(r.gameId));
  }
  return [...perDay.values()].filter((s) => s.size >= 3).length;
}

const count = (id: string, name: string, description: string, icon: string, goal: number): Achievement => ({
  id,
  name,
  description,
  icon,
  goal,
  progress: (ctx) => solved(ctx).length,
});

export const ACHIEVEMENTS: readonly Achievement[] = [
  count('solve-1', 'צעד ראשון', 'לפתור פאזל ראשון', '🌱', 1),
  count('solve-10', 'מתחממת', 'לפתור 10 פאזלים', '🔥', 10),
  count('solve-50', 'על גלגלים', 'לפתור 50 פאזלים', '🚲', 50),
  count('solve-100', 'מאה!', 'לפתור 100 פאזלים', '💯', 100),
  count('solve-500', 'אגדה', 'לפתור 500 פאזלים', '👑', 500),
  { id: 'all-games', name: '[סקרנית|סקרן]', description: 'לפתור כל משחק לפחות פעם אחת', icon: '🧭', goal: 1, progress: (ctx) => (new Set(solved(ctx).map((r) => r.gameId)).size >= ctx.gameCount ? 1 : 0) },
  { id: 'variety-5', name: '[טועמת|טועם] מהכול', description: 'לפתור חמישה משחקים שונים', icon: '🎨', goal: 5, progress: (ctx) => new Set(solved(ctx).map((r) => r.gameId)).size },
  { id: 'clean-10', name: 'בלי עזרה', description: '10 פאזלים בלי רמזים', icon: '🧠', goal: 10, progress: (ctx) => solved(ctx).filter((r) => !r.result.hintsUsed).length },
  { id: 'perfect-10', name: 'שלושה כוכבים', description: '10 פאזלים בשלושה כוכבים מלאים', icon: '⭐', goal: 10, progress: (ctx) => solved(ctx).filter((r) => r.stars >= 3 * (DIFFICULTY_MULTIPLIER[r.difficulty as keyof typeof DIFFICULTY_MULTIPLIER] ?? 1)).length },
  { id: 'hard-1', name: 'לא [מפחדת|מפחד]', description: 'לפתור פאזל ברמת Krazy', icon: '⚡', goal: 1, progress: (ctx) => solved(ctx).filter((r) => r.difficulty >= 5).length },
  { id: 'hard-10', name: 'Krazy באמת', description: '10 פאזלים ברמת Krazy', icon: '🌪️', goal: 10, progress: (ctx) => solved(ctx).filter((r) => r.difficulty >= 5).length },
  { id: 'flawless-hard', name: '[מושלמת|מושלם]', description: 'פאזל קשה בלי טעויות ובלי רמזים', icon: '💎', goal: 1, progress: (ctx) => solved(ctx).filter((r) => r.difficulty >= 4 && !r.result.mistakes && !r.result.hintsUsed).length },
  { id: 'streak-3', name: 'שלושה ברצף', description: 'לשחק שלושה ימים ברצף', icon: '📅', goal: 3, progress: (ctx) => ctx.streak },
  { id: 'streak-7', name: 'שבוע שלם', description: 'שבעה ימים ברצף', icon: '🗓️', goal: 7, progress: (ctx) => ctx.streak },
  { id: 'streak-30', name: 'חודש של אתגרים', description: '30 ימים ברצף', icon: '🏆', goal: 30, progress: (ctx) => ctx.streak },
  { id: 'daily-1', name: 'יום מלא', description: 'לפתור את שלושת האתגרים של היום', icon: '☀️', goal: 1, progress: fullDays },
  { id: 'daily-7', name: 'שבוע של יומיים', description: 'שבעה ימים מלאים', icon: '🌈', goal: 7, progress: fullDays },
  { id: 'crossword-10', name: '[מלכת|מלך] התשבצים', description: 'לפתור 10 תשבצים', icon: '✏️', goal: 10, progress: (ctx) => of(ctx, 'crossword').length },
  { id: 'wordle-2', name: '[קוראת|קורא] מחשבות', description: 'וורדל בשני ניחושים או פחות', icon: '🔮', goal: 1, progress: (ctx) => of(ctx, 'wordle').filter((r) => (r.result.attempts ?? 9) <= 2).length },
  { id: 'worldle-1', name: 'בול!', description: 'וורלדל בניחוש הראשון', icon: '🎯', goal: 1, progress: (ctx) => of(ctx, 'worldle').filter((r) => r.result.attempts === 1).length },
  { id: 'globle-3', name: 'מצפן פנימי', description: 'גלובל בשלושה ניחושים או פחות', icon: '🌍', goal: 1, progress: (ctx) => of(ctx, 'globle').filter((r) => (r.result.attempts ?? 99) <= 3).length },
  { id: 'connections-0', name: 'רואה קשרים', description: 'קשרים בלי אף טעות', icon: '🧩', goal: 1, progress: (ctx) => of(ctx, 'connections').filter((r) => !r.result.mistakes && !r.result.hintsUsed).length },
  { id: 'night-owl', name: '[ינשופה|ינשוף]', description: 'לפתור פאזל אחרי חצות', icon: '🦉', goal: 1, progress: (ctx) => solved(ctx).filter((r) => hour(r) < 5).length },
  { id: 'early-bird', name: 'ציפור בוקר', description: 'לפתור פאזל לפני שמונה בבוקר', icon: '🐦', goal: 1, progress: (ctx) => solved(ctx).filter((r) => hour(r) >= 5 && hour(r) < 8).length },
  { id: 'builder-1', name: 'הלבנה הראשונה', description: 'לקנות משהו ראשון לעיר', icon: '🧱', goal: 1, progress: (ctx) => ctx.purchases.filter((p) => p.itemId !== 'hall' && itemById(p.itemId) !== undefined).length },
  { id: 'builder-20', name: '[אדריכלית|אדריכל]', description: '20 דברים בעיר', icon: '🏗️', goal: 20, progress: (ctx) => ctx.purchases.filter((p) => p.itemId !== 'hall' && itemById(p.itemId) !== undefined).length },
  { id: 'land-1', name: 'שטח חדש', description: 'לפתוח שכונה חדשה', icon: '🗺️', goal: 1, progress: (ctx) => ctx.purchases.filter((p) => p.itemId.startsWith('land:')).length },
  { id: 'finale', name: 'הבית על הגבעה', description: 'לבנות את הבית על הגבעה', icon: '🏡', goal: 1, progress: (ctx) => (ctx.purchases.some((p) => p.itemId === FINALE) ? 1 : 0) },
];

/** Stars each achievement pays, once, when it is reached: harder ones pay more. */
export const ACHIEVEMENT_STARS: Readonly<Record<string, number>> = {
  'solve-1': 5, 'solve-10': 10, 'solve-50': 25, 'solve-100': 40, 'solve-500': 100,
  'all-games': 30, 'variety-5': 10, 'clean-10': 15, 'perfect-10': 20,
  'hard-1': 10, 'hard-10': 30, 'flawless-hard': 15,
  'streak-3': 10, 'streak-7': 25, 'streak-30': 80, 'daily-1': 10, 'daily-7': 30,
  'crossword-10': 15, 'wordle-2': 15, 'worldle-1': 10, 'globle-3': 10, 'connections-0': 15,
  'night-owl': 5, 'early-bird': 5, 
  // The city's own are for the pride of it: stars come from the games alone.
  'builder-1': 0, 'builder-20': 0, 'land-1': 0, finale: 0,
};
export const achievementStars = (id: string) => ACHIEVEMENT_STARS[id] ?? 5;

export interface AchievementStatus {
  readonly achievement: Achievement;
  readonly value: number;
  readonly done: boolean;
}

export function achievementStatus(ctx: AchievementContext): AchievementStatus[] {
  return ACHIEVEMENTS.map((achievement) => {
    const value = Math.min(achievement.goal, achievement.progress(ctx));
    return { achievement, value, done: value >= achievement.goal };
  });
}
