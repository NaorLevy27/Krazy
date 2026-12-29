import { readStory, reached, stationLevel, STORY, storySeed, type StoryGoal } from '@krazy/economy';
import { registry } from '../app/games';
import { store } from '../app/store';
import { playPath } from './challenge';

export const GOAL: Readonly<Record<StoryGoal, string>> = { solve: 'לפתור', two: 'לפחות 2 כוכבים', three: '3 כוכבים', clean: 'לפתור בלי רמז' };

/** The board of a station: the one in progress, or a new one after a try that missed. */
export async function stationPath(chapter: number, station: number, heatLevel: number): Promise<string> {
  const { game } = STORY[chapter]!.stations[station]!, results = await store.results(game);
  const tried = results.flatMap((r) => (r.seed.startsWith('story:') ? [readStory(r.seed)] : [])).filter((s) => s?.chapter === chapter && s.station === station);
  const variant = tried.reduce((n, s) => Math.max(n, s!.variant + 1), 0);
  // One that was begun keeps its level, whatever happened since.
  for (const level of [stationLevel(chapter, station, heatLevel), STORY[chapter]!.stations[station]!.level]) {
    const saved = await store.loadGame(storySeed(chapter, station, level, variant)).catch(() => undefined);
    if (saved && !saved.solved) return playPath(game, saved.seed, level);
  }
  const level = stationLevel(chapter, station, heatLevel);
  return playPath(game, storySeed(chapter, station, level, variant), level);
}

/** What a board has to do with the journey, if it has. */
export function storyOf(seed: string, gameId: string) {
  const s = seed.startsWith('story:') ? readStory(seed) : null;
  if (!s) return null;
  const at = STORY[s.chapter]!.stations[s.station]!;
  return at.game === gameId && registry.has(gameId) ? { ...s, goal: at.goal, line: GOAL[at.goal], met: (r: Parameters<typeof reached>[1]) => reached(at.goal, r) } : null;
}
