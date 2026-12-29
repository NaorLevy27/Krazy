import { ARCADE_PLAYERS, simulateArcade, type ArcadeRun } from '../src/arcadeSim';
import { HALLS, SET } from '../src/claw';

const RUNS = 200;
const all = HALLS.reduce((n, h) => n + h.machines.length, 0) * SET.length;
for (const p of ARCADE_PLAYERS) {
  const runs = Array.from({ length: RUNS }, (_, i) => simulateArcade(p, String(i)));
  const mean = (f: (r: ArcadeRun) => number) => runs.reduce((n, r) => n + f(r), 0) / RUNS;
  const when = (f: (r: ArcadeRun) => number | null) => {
    const d = runs.map(f).filter((x): x is number => x !== null).sort((a, b) => a - b);
    return d.length ? `day ${d[Math.floor(d.length / 2)]} (${Math.round((100 * d.length) / RUNS)}%)` : '-';
  };
  const income = mean((r) => Object.values(r.earned).reduce((a, b) => a + b, 0)), out = mean((r) => r.spent.claw + r.spent.packs);
  console.log(`${p.name}: in ${Math.round(income)} (${Math.round(income / 30)}/day; games ${Math.round((100 * mean((r) => r.earned.games)) / income)}%), out ${Math.round(out)}, kept ${Math.round((100 * (income - out)) / income)}%`);
  console.log(`  pulls/day ${(mean((r) => r.pulls) / 30).toFixed(1)}, caught ${Math.round((100 * mean((r) => r.caught)) / mean((r) => r.pulls))}%, dolls ${mean((r) => r.dolls).toFixed(1)}/${all}, sets ${mean((r) => r.sets).toFixed(1)}/8, first set ${when((r) => r.firstSet)}, first legendary ${when((r) => r.firstLegendary)}, packs ${mean((r) => r.packs).toFixed(1)}, longest drought ${Math.max(...runs.map((r) => r.drought))}`);
}
