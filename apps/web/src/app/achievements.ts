import { achievementStatus, type AchievementStatus } from '@krazy/economy';
import { streak } from '@krazy/storage';
import { registry } from './games';
import { store } from './store';

export async function loadAchievements(): Promise<AchievementStatus[]> {
  const [results, purchases] = await Promise.all([store.results(), store.purchases()]);
  return achievementStatus({ results, purchases, gameCount: registry.list().length, streak: streak(results) });
}

/** Achievements unlocked since last asked, each reported once. */
export async function newlyUnlocked(): Promise<AchievementStatus[]> {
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
