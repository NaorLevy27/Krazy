import { ARCADE_PLAYERS, simulateArcade, type ArcadeRun } from '../src/arcadeSim';
import { HALLS, SET } from '../src/claw';

/* tsx scripts/arcade.ts [days] [coins to start with] */
const RUNS = 200, DAYS = Number(process.argv[2] ?? 30), START = Number(process.argv[3] ?? 0);
const all = (HALLS.reduce((n, h) => n + h.machines.length, 0) + Math.ceil(DAYS / 42)) * SET.length;
for (const p of ARCADE_PLAYERS) {
  const runs = Array.from({ length: RUNS }, (_, i) => simulateArcade(p, String(i), DAYS, START));
  const mean = (f: (r: ArcadeRun) => number) => runs.reduce((n, r) => n + f(r), 0) / RUNS;
  const when = (f: (r: ArcadeRun) => number | null) => {
    const d = runs.map(f).filter((x): x is number => x !== null).sort((a, b) => a - b);
    return d.length ? `day ${d[Math.floor(d.length / 2)]} (${Math.round((100 * d.length) / RUNS)}%)` : 'never';
  };
  const income = mean((r) => r.earned) + START, pc = (n: number) => `${Math.round((100 * n) / income)}%`;
  console.log(`${p.name}: ${Math.round(mean((r) => r.earned) / DAYS)}/day; claw ${pc(mean((r) => r.spent.claw))}, tickets ${pc(mean((r) => r.spent.fun))} (${(mean((r) => r.tickets) / DAYS).toFixed(0)}/day, ${mean((r) => r.chosen).toFixed(0)} chosen), packs ${pc(mean((r) => r.spent.packs))}, shop ${pc(mean((r) => r.spent.shop))}, shine ${pc(mean((r) => r.spent.shine))}, kept ${pc(mean((r) => r.left))}`);
  console.log(`  pulls/day ${(mean((r) => r.pulls) / DAYS).toFixed(1)}, caught ${Math.round((100 * mean((r) => r.caught)) / mean((r) => r.pulls))}%, dolls ${mean((r) => r.dolls).toFixed(1)}/${all}, sets ${mean((r) => r.sets).toFixed(1)}, wear ${mean((r) => r.wear).toFixed(0)}, first set ${when((r) => r.firstSet)}, wonderful ${when((r) => r.wonderful)}, legendary ${when((r) => r.legendary)}`);
}
