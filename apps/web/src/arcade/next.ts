import { EXTRA, hasKrazyk, inSet, SET, type Shelf } from '@krazy/economy';

/** The nearest thing to chase: in the fullest series still open, the easiest one missing. */
export function nextMissing(shelf: Shelf, machines: readonly string[]): { readonly series: string; readonly i: number; readonly have: number } | null {
  const open = machines.filter((m) => !hasKrazyk(shelf, m, EXTRA)).sort((a, b) => inSet(shelf, b) - inSet(shelf, a));
  const series = open[0];
  if (!series) return null;
  return { series, i: SET.findIndex((_, i) => !hasKrazyk(shelf, series, i)), have: inSet(shelf, series) };
}
