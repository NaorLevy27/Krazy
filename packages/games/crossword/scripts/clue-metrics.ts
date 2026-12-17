/*
 * Measures the clue bank and what players actually get, so a change to the clues can be compared
 * before and after on the same numbers.
 *   tsx scripts/clue-metrics.ts [puzzles per level, default 200]
 * Prints one JSON object. Deterministic: the same bank gives the same numbers.
 */
import { createRng, type Difficulty } from '@krazy/game-sdk';
import { crossword, setRecentAnswers } from '../src/index';
import { cluesByAnswer, editorial, mixError, TIERS, type Tier } from '../src/editorial';
import { LIBRARY } from '../src/library';

const N = Number(process.argv[2] ?? 200);
const pct = (a: number, b: number) => Math.round((1000 * a) / Math.max(1, b)) / 10;

// The bank.
const { clues, rejected } = editorial();
const by = cluesByAnswer();
const tiers = Object.fromEntries(TIERS.map((t) => [t, clues.filter((c) => c.tier === t).length]));
const single = [...by.values()].filter((o) => o.length === 1).length;
const status: Record<string, number> = {};
for (const c of clues) status[c.status] = (status[c.status] ?? 0) + 1;
const textAnswers = new Map<string, Set<string>>();
for (const c of clues) textAnswers.set(c.clue, new Set([...(textAnswers.get(c.clue) ?? []), c.answer]));
const sharedTexts = [...textAnswers.values()].filter((s) => s.size > 1).length;

// The library: how many grid slots can be given a clue of each rating.
const slots = new Map<string, number>();
for (const lib of Object.values(LIBRARY.mixed)) for (const g of lib.grids) for (const w of g) slots.set(w[0], (slots.get(w[0]) ?? 0) + 1);
const totalSlots = [...slots.values()].reduce((s, n) => s + n, 0);
const slotsWith = (ok: (t: Tier) => boolean) => [...slots].filter(([a]) => (by.get(a) ?? []).some((c) => ok(c.tier))).reduce((s, [, n]) => s + n, 0);
const libSingle = [...slots.keys()].filter((a) => (by.get(a)?.length ?? 0) === 1).length;

// Puzzles as dealt: N per level, each one steering clear of the last few, like the app does.
const FILLERS = new Set([...slots].filter(([a]) => a.length === 2).sort((x, y) => y[1] - x[1]).slice(0, 20).map(([a]) => a));
const levels: Record<string, unknown> = {};
for (const level of [1, 2, 3, 4, 5] as Difficulty[]) {
  let err = 0, mean = 0, hard = 0, entries = 0, fillers = 0, repeatsA = 0, repeatsC = 0, verified = 0;
  const lastA: string[][] = [], lastC: string[][] = [];
  for (let i = 0; i < N; i++) {
    setRecentAnswers(lastA.slice(-3).flat());
    const p = crossword.generate(createRng(`metrics:${level}:${i}`), level);
    const ts = p.entries.map((e) => e.tier!);
    err += mixError(ts, level) / ts.length;
    mean += ts.reduce((s, t) => s + t, 0) / ts.length;
    hard += ts.filter((t) => t >= 4).length / ts.length;
    fillers += p.entries.filter((e) => FILLERS.has(e.answer)).length;
    verified += p.entries.filter((e) => e.verified).length;
    entries += p.entries.length;
    const a = p.entries.map((e) => e.answer), c = p.entries.map((e) => `${e.answer}|${e.clue}`);
    const prevA = new Set(lastA.slice(-3).flat()), prevC = new Set(lastC.slice(-3).flat());
    if (i) (repeatsA += a.filter((x) => prevA.has(x)).length / a.length), (repeatsC += c.filter((x) => prevC.has(x)).length / c.length);
    lastA.push(a), lastC.push(c);
  }
  setRecentAnswers([]);
  levels[level] = {
    mixErrorPerEntry: +(err / N).toFixed(3),
    meanTier: +(mean / N).toFixed(2),
    hardShare: pct(hard, N),
    fillersPerGrid: +(fillers / N).toFixed(1),
    verifiedShare: pct(verified, entries),
    answerRepeatVsLast3: pct(repeatsA, N - 1),
    clueRepeatVsLast3: pct(repeatsC, N - 1),
  };
}

console.log(
  JSON.stringify(
    {
      bank: { clues: clues.length, rejected: rejected.length, answers: by.size, singleClueAnswers: pct(single, by.size), tiers, status, sharedClueTexts: sharedTexts },
      library: {
        grids: Object.values(LIBRARY.mixed).reduce((s, l) => s + l.grids.length, 0),
        slots: totalSlots,
        answers: slots.size,
        singleClueAnswers: pct(libSingle, slots.size),
        slotsWithTier3Up: pct(slotsWith((t) => t >= 3), totalSlots),
        slotsWithTier4Up: pct(slotsWith((t) => t >= 4), totalSlots),
      },
      levels,
    },
    null,
    1,
  ),
);
