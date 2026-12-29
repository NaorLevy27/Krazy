/*
 * What a player meets over a level's stages, against the content goals:
 *   tsx scripts/accept.ts [stages per level, default 30]
 */
import { createRng, setDealSeed, STAGES_PER_LEVEL, type Difficulty } from '@krazy/game-sdk';
import { crossword } from '../src/index';

const N = Number(process.argv[2] ?? STAGES_PER_LEVEL);
for (const d of [1, 2, 3, 4, 5] as Difficulty[]) {
  const clues = new Map<string, number>(), answers = new Map<string, number>(), last = new Map<string, number>();
  const tiers = [0, 0, 0, 0, 0, 0];
  let two = 0, all = 0, near = 0;
  for (let i = 0; i < N; i++) {
    // Past the level's last stage, the walk over the shelf goes on as it does for the daily puzzle.
    const seed = N <= STAGES_PER_LEVEL ? `stage:crossword:${(d - 1) * STAGES_PER_LEVEL + i + 1}` : `daily:${new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)}:crossword`;
    setDealSeed(seed);
    for (const e of crossword.generate(createRng(seed), d).entries) {
      const key = `${e.answer}|${e.clue}`;
      all++, tiers[e.tier!]!++, (two += +(e.answer.length === 2));
      clues.set(key, (clues.get(key) ?? 0) + 1), answers.set(e.answer, (answers.get(e.answer) ?? 0) + 1);
      if (i - (last.get(key) ?? -99) <= 5) near++;
      last.set(key, i);
    }
  }
  const pct = (n: number) => `${((100 * n) / all).toFixed(1)}%`;
  const top = [...clues].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k}×${n}`);
  console.log(`level ${d}: per clue ${(all / clues.size).toFixed(2)}, per answer ${(all / answers.size).toFixed(2)}, seen in last 5 ${pct(near)}, tiers ${tiers.slice(1).map(pct).join(' ')}, two-letter ${pct(two)}, top ${top.join('  ')}`);
}
