import { HEAT_LEVELS, heatLevel } from '../src/heat';
import { HEAT_PLAYERS, simulateHeat } from '../src/heatSim';
const N = 200;
const mid = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!;
for (const p of HEAT_PLAYERS) {
  const runs = Array.from({ length: N }, (_, i) => simulateHeat(p, String(i)));
  const totals = runs.map((r) => r.total);
  console.log(`${p.name}: median ${mid(totals)} (${Math.min(...totals)}-${Math.max(...totals)}), level ${heatLevel(mid(totals)).level} after 30 days`);
  console.log('  ' + HEAT_LEVELS.map((_, i) => i + 1).filter((l) => l > 1 && runs.filter((r) => r.reached[l]).length > N / 2).map((l) => `L${l}: day ${mid(runs.map((r) => r.reached[l] ?? 99))}`).join(', '));
  console.log(`  level 3 within a week: ${Math.round((100 * runs.filter((r) => (r.reached[3] ?? 99) <= 7).length) / N)}%, level 12 within a month: ${Math.round((100 * runs.filter((r) => r.reached[12]).length) / N)}%`);
}
