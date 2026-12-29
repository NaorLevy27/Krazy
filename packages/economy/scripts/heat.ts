import { HEAT_TITLES, heatAt, heatLevel, TOP_LEVEL } from '../src/heat';
import { HEAT_PLAYERS, simulateHeat } from '../src/heatSim';
const N = 200;
const mid = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!;
for (const p of HEAT_PLAYERS) {
  const runs = Array.from({ length: N }, (_, i) => simulateHeat(p, String(i)));
  const total = mid(runs.map((r) => r.total));
  const on = (l: number) => mid(runs.map((r) => r.reached[l] ?? 99));
  console.log(`${p.name}: ${total} heat, level ${heatLevel(total).level} (${heatLevel(total).title}) after 30 days; ${heatLevel(mid(runs.map((r) => r.perDay.slice(0, 7).reduce((a, b) => a + b, 0)))).level} after a week; level ${TOP_LEVEL} in about ${Math.round(heatAt(TOP_LEVEL) / (total / 30) / 30)} months`);
  console.log('  ' + HEAT_TITLES.slice(1).filter((t) => on(t.level) < 99).map((t) => `${t.title} (${t.level}): day ${on(t.level)}`).join(', '));
  console.log(`  level 3 within a week: ${Math.round((100 * runs.filter((r) => (r.reached[3] ?? 99) <= 7).length) / N)}%, level 5 within a month: ${Math.round((100 * runs.filter((r) => r.reached[5]).length) / N)}%, top within a month: ${Math.round((100 * runs.filter((r) => r.reached[TOP_LEVEL]).length) / N)}%`);
}
