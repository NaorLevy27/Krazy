import { CITY, CITY_KINDS, type CityConfig, type CityKind, type CityTarget } from './cityConfig';
import { collect, levelOf, newCity, nextGoal, nextLevel, obstacles, priceOf, settle, start, storageOf, waiting, type CityState } from './cityEngine';

/*
 * Thirty days of play, by the real rules. A player comes at fixed hours, plays a few games,
 * spends part of the stars on decorations, collects, and puts every free worker to work.
 * Used by the balance test and by scripts/city-balance.
 */

export interface SimPlayer {
  readonly name: string;
  /** Hours of the day they come. */
  readonly visits: readonly number[];
  /** Days of the week they skip. */
  readonly skips: readonly number[];
  readonly gamesPerVisit: number;
  readonly starsPerGame: number;
  /** Stars for finishing the day's three. */
  readonly dailyBonus: number;
  /** Share of the stars that goes to decorations, clothes and furniture. */
  readonly decor: number;
}

export const SIM_PLAYERS: readonly SimPlayer[] = [
  { name: 'מזדמן', visits: [21], skips: [2, 6], gamesPerVisit: 2, starsPerGame: 4.5, dailyBonus: 0, decor: 0.15 },
  { name: 'ממוצע', visits: [8, 20], skips: [], gamesPerVisit: 2.5, starsPerGame: 5.5, dailyBonus: 5, decor: 0.25 },
  { name: 'פעיל', visits: [8, 13, 18, 23], skips: [], gamesPerVisit: 3, starsPerGame: 7, dailyBonus: 5, decor: 0.3 },
];

export interface SimResult {
  readonly player: SimPlayer;
  readonly earned: number;
  readonly made: { wood: number; stone: number };
  /** Day (from 0, fractional) each thing was finished: "mill:2" → 3.4. */
  readonly done: ReadonlyMap<string, number>;
  /** Visits, those that started something, and those with nothing at all left to aim for. */
  readonly visits: number;
  readonly busyVisits: number;
  readonly aimless: number;
  /** Longest stretch, in days, in which nothing was started. */
  readonly longestWait: number;
  /** What held the next goal back, by visits. */
  readonly heldBy: Readonly<Record<string, number>>;
  /** Visits that found the warehouse full of wood or stone. */
  readonly storeFull: number;
  readonly stars: number;
  readonly state: CityState;
}

const HOUR = 3_600_000;

export function simulate(player: SimPlayer, days = 30, cfg: CityConfig = CITY): SimResult {
  let s = newCity(0, cfg);
  let stars = 0, earned = 0, visits = 0, busyVisits = 0, aimless = 0, storeFull = 0, lastStart = 0, longestWait = 0;
  const made = { wood: 0, stone: 0 };
  const done = new Map<string, number>();
  const heldBy: Record<string, number> = {};
  for (let day = 0; day < days; day++) {
    if (player.skips.includes(day % 7)) continue;
    player.visits.forEach((h, vi) => {
      const now = (day * 24 + h - player.visits[0]!) * HOUR;
      visits++;
      const got = Math.round(player.gamesPerVisit * player.starsPerGame) + (vi === player.visits.length - 1 ? player.dailyBonus : 0);
      earned += got;
      stars += got * (1 - player.decor);
      const act = (at: number) => {
        s = settle(s, at, cfg);
        for (const k of CITY_KINDS) {
          if (waiting(s, k, at, cfg) < 1) continue;
          const r = collect(s, k, at, cfg);
          s = r.state;
          if (r.haul) made[r.haul.resource] += r.haul.amount;
        }
        let began = false;
        for (;;) {
          const goal = nextGoal(s, cfg);
          const can = (t: CityTarget) => obstacles(s, t, stars, cfg).length === 0;
          let pick: CityTarget | null = can(goal) ? goal : null;
          if (!pick) {
            // Something small on the side, when it hardly touches what the goal needs.
            const g = priceOf(goal, nextLevel(s, goal), cfg);
            const side = ([...CITY_KINDS, 'land'] as CityTarget[]).filter((t) => t !== goal && can(t)).filter((t) => {
              const p = priceOf(t, nextLevel(s, t), cfg)!;
              return !g || (stars - p.stars >= Math.min(stars, g.stars) * 0.8 && s.wood - p.wood >= Math.min(s.wood, g.wood) * 0.9 && s.stone - p.stone >= Math.min(s.stone, g.stone) * 0.9);
            });
            pick = side[0] ?? null;
          }
          if (!pick) {
            const no = obstacles(s, goal, stars, cfg);
            for (const o of no) heldBy[o] = (heldBy[o] ?? 0) + 1;
            if (no.includes('max')) aimless++;
            break;
          }
          const level = nextLevel(s, pick);
          const r = start(s, pick, level, stars, at, cfg);
          s = r.state;
          stars = r.stars;
          began = true;
          done.set(`${pick}:${level}`, s.jobs.find((j) => j.target === pick)!.end / HOUR / 24);
        }
        return began;
      };
      // They stay a little: what takes minutes finishes in front of them.
      const began = [0, 6, 20].map((min) => act(now + min * 60_000)).some(Boolean);
      const cap = storageOf(s, cfg);
      if (s.wood >= cap || s.stone >= cap) storeFull++;
      if (began) {
        busyVisits++;
        longestWait = Math.max(longestWait, (now - lastStart) / HOUR / 24);
        lastStart = now;
      }
    });
  }
  longestWait = Math.max(longestWait, days - lastStart / HOUR / 24);
  return { player, earned, made, done, visits, busyVisits, aimless, longestWait, heldBy, storeFull, stars, state: settle(s, days * 24 * HOUR, cfg) };
}

/** The day each town hall level stood, for a quick look. */
export const hallDays = (r: SimResult) => [2, 3, 4, 5].map((l) => r.done.get(`hall:${l}`) ?? null);
export const levelsOf = (r: SimResult): Partial<Record<CityKind, number>> => Object.fromEntries(CITY_KINDS.map((k) => [k, levelOf(r.state, k)]));
