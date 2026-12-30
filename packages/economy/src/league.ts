import { weekOf } from './quests';

/*
 * The weekly league. It is worked out from one's own heat, week after week: enough of it moves up,
 * a weak week moves one down, and a week away changes nothing. The place among friends is told
 * beside it, and the best week of a month becomes a doll with its date and place.
 */
export interface League {
  readonly name: string;
  readonly icon: string;
  readonly color: string;
  /** The week's heat that moves up; null at the top. */
  readonly up: number | null;
  /** Less than this moves down. */
  readonly stay: number;
  /** What reaching it for the first time gives: something to wear, and only from here. */
  readonly prize: string | null;
}
export const LEAGUES: readonly League[] = [
  { name: 'ארד', icon: '🥉', color: '#c9834f', up: 150, stay: 0, prize: null },
  { name: 'כסף', icon: '🥈', color: '#dfe6ff', up: 400, stay: 60, prize: 'league-silver' },
  { name: 'זהב', icon: '🥇', color: '#ffd23f', up: 800, stay: 180, prize: 'league-gold' },
  { name: 'יהלום', icon: '💎', color: '#5ce1e6', up: 1_400, stay: 400, prize: 'league-diamond' },
  { name: 'Krazy', icon: '👑', color: '#ff5ca8', up: null, stay: 700, prize: 'league-krazy' },
];
export interface LeagueWeek {
  readonly key: string;
  readonly heat: number;
  /** The league it was played in, and the one it led to. */
  readonly league: number;
  readonly to: number;
}
export interface LeagueState {
  readonly league: number;
  readonly heat: number;
  readonly weeks: readonly LeagueWeek[];
}
export const nextLeague = (league: number, heat: number) => {
  const l = LEAGUES[league]!;
  return heat <= 0 ? league : l.up !== null && heat >= l.up ? league + 1 : heat < l.stay ? league - 1 : league;
};
export function leagueOf(events: readonly { readonly at: number; readonly points: number }[], now: number): LeagueState {
  const sum = new Map<string, number>(), here = weekOf(now).key;
  for (const e of events) {
    const { key } = weekOf(e.at);
    sum.set(key, (sum.get(key) ?? 0) + e.points);
  }
  let league = 0;
  const weeks: LeagueWeek[] = [];
  // Weeks without a game are not in the list, so they change nothing.
  for (const [key, heat] of [...sum].filter(([k]) => k < here).sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const to = nextLeague(league, heat);
    weeks.push({ key, heat, league, to });
    league = to;
  }
  return { league, heat: sum.get(here) ?? 0, weeks };
}
/** Place of `me` in each finished week, among those who played it. */
export function placesOf(rows: readonly { readonly id: string; readonly week: string; readonly heat: number }[], me: string, now: number): Readonly<Record<string, readonly [place: number, of: number]>> {
  const here = weekOf(now).key, out: Record<string, readonly [number, number]> = {};
  for (const mine of rows.filter((r) => r.id === me && r.week < here)) {
    const all = rows.filter((r) => r.week === mine.week);
    out[mine.week] = [all.filter((r) => r.heat > mine.heat).length + 1, all.length];
  }
  return out;
}
/** The prizes of every league ever reached: a week that went down takes nothing back. */
export const leaguePrizes = (weeks: readonly LeagueWeek[]): readonly string[] => LEAGUES.slice(0, weeks.reduce((n, w) => Math.max(n, w.league, w.to), 0) + 1).flatMap((l) => l.prize ?? []);
