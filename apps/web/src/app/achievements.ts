import { dayRow, achievementStars, achievementStatus, type AchievementStatus } from '@krazy/economy';
import { registry } from './games';
import { store } from './store';

export async function loadAchievements(): Promise<AchievementStatus[]> {
  const [results, purchases] = await Promise.all([store.results(), store.purchases()]);
  // The closed city's own stay with whoever has them, and are nobody's goal any more.
  return achievementStatus({ results, purchases, gameCount: registry.list().length, streak: dayRow(results.filter((r) => r.result.solved).map((r) => r.finishedAt), purchases).days }).filter((a) => a.done || achievementStars(a.achievement.id) > 0);
}

/** The one closest to being reached, counted in steps: the next small goal. */
export function nextAchievement(all: readonly AchievementStatus[]): AchievementStatus | null {
  const open = all.filter((a) => !a.done && a.achievement.goal > 1 && achievementStars(a.achievement.id) > 0);
  const near = (a: AchievementStatus) => a.value / a.achievement.goal;
  return open.sort((a, b) => near(b) - near(a) || a.achievement.goal - b.achievement.goal)[0] ?? null;
}

/** Achievements unlocked since last asked, each reported once. */
export async function newlyUnlocked(): Promise<AchievementStatus[]> {
  await grantAchievementStars();
  const all = await loadAchievements();
  const fresh: AchievementStatus[] = [];
  for (const a of all) {
    if (!a.done) continue;
    const key = `ach:${a.achievement.id}`;
    if (await store.seen(key)) continue;
    await store.markSeen(key);
    fresh.push(a);
  }
  return fresh;
}

/** Pays every reached achievement's stars, once each (a bonus per achievement id). */
export async function grantAchievementStars(): Promise<number> {
  const [all, have] = await Promise.all([loadAchievements(), store.bonuses()]);
  const paid = new Set(have.map((b) => b.id));
  let total = 0;
  for (const a of all) {
    const id = `ach:${a.achievement.id}`;
    if (!a.done || paid.has(id)) continue;
    const stars = achievementStars(a.achievement.id);
    await store.addBonus({ id, stars, at: Date.now(), reason: 'achievement' });
    total += stars;
  }
  return total;
}
