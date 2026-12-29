/*
 * Which games a draw brings. Every game but the two crosswords is in it, and those not met in a
 * battle for the longest come first, so none is left out for long. Among them it is luck.
 */

export interface Drawable {
  readonly id: string;
  readonly category: string;
  readonly minutes: number;
}

/** Long and quiet: played in a battle only when someone picks them. */
const BY_CHOICE = new Set(['crossword', 'english-crossword']);
/** From this many minutes a game is long, and a match gets one of those at most. */
const LONG = 5;
/** How many more than needed are in the running: enough for a surprise, few enough that all get their turn. */
const LUCK = 3;

export function drawGames(all: readonly Drawable[], n: number, lastMet: ReadonlyMap<string, number>, random: () => number = Math.random): string[] {
  const shuffled = all.filter((g) => !BY_CHOICE.has(g.id)).map((g) => ({ g, luck: random() }));
  shuffled.sort((a, b) => (lastMet.get(a.g.id) ?? 0) - (lastMet.get(b.g.id) ?? 0) || a.luck - b.luck);
  const left = shuffled.map((x) => x.g);
  const out: Drawable[] = [];
  while (out.length < n && left.length) {
    // One long game to a match, and no kind of game twice while another kind is waiting.
    const long = out.some((g) => g.minutes >= LONG);
    const fits = left.filter((g) => !long || g.minutes < LONG);
    const fresh = fits.filter((g) => !out.some((o) => o.category === g.category));
    const from = (fresh.length ? fresh : fits.length ? fits : left).slice(0, 1 + LUCK);
    // The one that waited longest is the likeliest.
    const pick = from[Math.floor(random() * random() * from.length)]!;
    out.push(pick);
    left.splice(left.indexOf(pick), 1);
  }
  // Out of its turn order, so the long one isn't always first.
  return out.map((g) => ({ g, luck: random() })).sort((a, b) => a.luck - b.luck).map((x) => x.g.id);
}
