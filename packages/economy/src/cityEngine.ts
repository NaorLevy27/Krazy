import { CITY, type CityConfig, type CityKind, type CityLevel, type CityResource, type CityTarget } from './cityConfig';

/*
 * The city's rules as plain functions over a state and a moment in time. Nothing here ticks:
 * what a building has made is worked out from when it was last settled. The server runs the
 * same rules in SQL (krazy.city_* in supabase/migrations) and its answer is the one that
 * counts; these are for showing the city between answers, and for the balance simulation.
 */

export interface CityBuildingState {
  readonly level: number;
  /** Made and waiting in the building, as of `since` (server time, ms). */
  readonly stored: number;
  readonly since: number;
}

export interface CityJob {
  readonly target: CityTarget;
  /** The level it reaches (for land: the district it opens). */
  readonly level: number;
  readonly start: number;
  readonly end: number;
}

export interface CityState {
  readonly wood: number;
  readonly stone: number;
  readonly buildings: Readonly<Partial<Record<CityKind, CityBuildingState>>>;
  /** Districts opened after the first one. */
  readonly land: number;
  readonly jobs: readonly CityJob[];
  /** Units given at the market today. */
  readonly traded: number;
}

const EPS = 1e-6;
const HOUR_MS = 3_600_000;

export const newCity = (now: number, cfg: CityConfig = CITY): CityState => ({ ...cfg.start, buildings: { hall: { level: 1, stored: 0, since: now } }, land: 0, jobs: [], traded: 0 });

export const levelOf = (s: CityState, kind: CityKind) => s.buildings[kind]?.level ?? 0;
const gives = (s: CityState, kind: CityKind, cfg: CityConfig) => cfg.buildings[kind].gives?.[levelOf(s, kind) - 1] ?? 0;
const kinds = (cfg: CityConfig) => Object.keys(cfg.buildings) as CityKind[];

/** Percent the whole city's production is up by. */
export const boostOf = (s: CityState, cfg: CityConfig = CITY) => kinds(cfg).reduce((n, k) => n + (cfg.buildings[k].type === 'boost' || cfg.buildings[k].type === 'special' ? gives(s, k, cfg) : 0), 0);
export const workersOf = (s: CityState, cfg: CityConfig = CITY) => Math.max(cfg.baseWorkers, gives(s, 'builders', cfg));
/** Room for each resource. */
export const storageOf = (s: CityState, cfg: CityConfig = CITY) => gives(s, 'hall', cfg) + gives(s, 'warehouse', cfg) + s.land * cfg.landStorage;

/** Who lives here, and who still waits for a home. */
export function peopleOf(s: CityState, cfg: CityConfig = CITY): { housed: number; wanting: number; waiting: number } {
  const housed = kinds(cfg).reduce((n, k) => n + (cfg.buildings[k].people?.[levelOf(s, k) - 1] ?? 0), 0);
  const wanting = cfg.wanting[Math.max(1, levelOf(s, 'hall')) - 1] ?? 0;
  return { housed, wanting, waiting: Math.max(0, wanting - housed) };
}

/** Units an hour, everything counted; `level` to look ahead. */
export const rateOf = (s: CityState, kind: CityKind, cfg: CityConfig = CITY, level = levelOf(s, kind)) => ((cfg.buildings[kind].gives?.[level - 1] ?? 0) * (100 + boostOf(s, cfg))) / 100;
export const capacityOf = (s: CityState, kind: CityKind, cfg: CityConfig = CITY, level = levelOf(s, kind)) => ((cfg.buildings[kind].holds?.[level - 1] ?? 0) * (100 + boostOf(s, cfg))) / 100;

/** What waits in a producer now. A clock that went backwards never takes anything away. */
export function waiting(s: CityState, kind: CityKind, now: number, cfg: CityConfig = CITY): number {
  const b = s.buildings[kind];
  if (!b || cfg.buildings[kind].type !== 'producer') return 0;
  const cap = capacityOf(s, kind, cfg);
  return Math.max(b.stored, Math.min(cap, b.stored + (rateOf(s, kind, cfg) * Math.max(0, now - b.since)) / HOUR_MS));
}

/** Milliseconds until a producer is full (0: it is). */
export function fullIn(s: CityState, kind: CityKind, now: number, cfg: CityConfig = CITY): number {
  const left = capacityOf(s, kind, cfg) - waiting(s, kind, now, cfg);
  return left <= EPS ? 0 : Math.ceil((left / rateOf(s, kind, cfg)) * HOUR_MS);
}

/** Everything made so far is written down, so a change of rate counts from this moment on. */
function accrue(s: CityState, now: number, cfg: CityConfig): CityState {
  const buildings = { ...s.buildings };
  for (const k of kinds(cfg)) {
    const b = buildings[k];
    if (b && cfg.buildings[k].type === 'producer') buildings[k] = { level: b.level, stored: waiting(s, k, now, cfg), since: Math.max(b.since, now) };
  }
  return { ...s, buildings };
}

/** Finishes every job whose time has come, each at its own moment. */
export function settle(s: CityState, now: number, cfg: CityConfig = CITY): CityState {
  let out = s;
  for (const j of [...s.jobs].filter((x) => x.end <= now).sort((a, b) => a.end - b.end || (a.target < b.target ? -1 : 1))) {
    out = accrue(out, j.end, cfg);
    out = { ...out, jobs: out.jobs.filter((x) => x !== j) };
    if (j.target === 'land') out = { ...out, land: j.level };
    else out = { ...out, buildings: { ...out.buildings, [j.target]: { level: j.level, stored: out.buildings[j.target]?.stored ?? 0, since: j.end } } };
  }
  return out;
}

/** Percent added when collecting `amount` from a building that holds `cap`. */
export const bonusFor = (amount: number, cap: number, cfg: CityConfig = CITY) => cfg.bonus.find((b) => amount >= cap * b.from - EPS)?.percent ?? 0;

export interface Haul {
  readonly kind: CityKind;
  readonly resource: CityResource;
  /** What goes into the warehouse, bonus included. */
  readonly amount: number;
  readonly percent: number;
  /** Not everything fits: the rest stays where it is. */
  readonly partly: boolean;
}

/** What collecting one building gives right now. */
export function haulOf(s: CityState, kind: CityKind, now: number, cfg: CityConfig = CITY): Haul | null {
  const resource = cfg.buildings[kind].makes;
  if (!resource || !s.buildings[kind]) return null;
  const held = waiting(s, kind, now, cfg);
  const percent = bonusFor(held, capacityOf(s, kind, cfg), cfg);
  const all = Math.floor((held * (100 + percent)) / 100 + EPS);
  const amount = Math.max(0, Math.min(all, storageOf(s, cfg) - s[resource]));
  return { kind, resource, amount, percent, partly: amount < all };
}

export function collect(s0: CityState, kind: CityKind, now: number, cfg: CityConfig = CITY): { state: CityState; haul: Haul | null } {
  const s = accrue(settle(s0, now, cfg), now, cfg);
  const haul = haulOf(s, kind, now, cfg);
  if (!haul || haul.amount < 1) return { state: s, haul: null };
  const b = s.buildings[kind]!;
  const stored = Math.max(0, b.stored - (haul.amount * 100) / (100 + haul.percent));
  return { state: { ...s, [haul.resource]: s[haul.resource] + haul.amount, buildings: { ...s.buildings, [kind]: { ...b, stored } } }, haul };
}

/* ---------------- building ---------------- */

/** The level a target would reach next. */
export const nextLevel = (s: CityState, target: CityTarget) => (target === 'land' ? s.land + 1 : levelOf(s, target) + 1);

/** What reaching `level` of a target takes, or null past the last one. */
export function priceOf(target: CityTarget, level: number, cfg: CityConfig = CITY): CityLevel | null {
  if (target !== 'land') return cfg.buildings[target].levels[level - 1] ?? null;
  const own = cfg.land[level - 1];
  if (own) return own;
  const last = cfg.land[cfg.land.length - 1]!;
  const n = level - cfg.land.length;
  // Never more than a full warehouse holds, however far the city spreads.
  const most = Math.max(...(cfg.buildings.warehouse.gives ?? []));
  return { stars: last.stars + n * cfg.landStep.stars, wood: Math.min(most, last.wood + n * cfg.landStep.wood), stone: Math.min(most, last.stone + n * cfg.landStep.stone), seconds: Math.min(86_400, last.seconds + n * cfg.landStep.seconds), hall: last.hall };
}

export type StartRefusal = 'unknown' | 'max' | 'stale' | 'busy' | 'hall' | 'needs' | 'worker' | 'stars' | 'wood' | 'stone';

/** Why the next level can't start, everything that stands in the way; empty when it can. */
export function obstacles(s: CityState, target: CityTarget, stars: number, cfg: CityConfig = CITY): StartRefusal[] {
  const p = priceOf(target, nextLevel(s, target), cfg);
  if (!p) return ['max'];
  const out: StartRefusal[] = [];
  if (s.jobs.some((j) => j.target === target)) out.push('busy');
  if (levelOf(s, 'hall') < p.hall) out.push('hall');
  if (Object.entries(p.needs ?? {}).some(([k, n]) => levelOf(s, k as CityKind) < n!)) out.push('needs');
  if (s.jobs.length >= workersOf(s, cfg)) out.push('worker');
  if (stars < p.stars) out.push('stars');
  if (s.wood < p.wood) out.push('wood');
  if (s.stone < p.stone) out.push('stone');
  return out;
}

export function start(s0: CityState, target: CityTarget, level: number, stars: number, now: number, cfg: CityConfig = CITY): { state: CityState; stars: number; refused?: StartRefusal } {
  const s = settle(s0, now, cfg);
  if (level !== nextLevel(s, target)) return { state: s, stars, refused: 'stale' };
  const no = obstacles(s, target, stars, cfg)[0];
  if (no) return { state: s, stars, refused: no };
  const p = priceOf(target, level, cfg)!;
  return { state: { ...s, wood: s.wood - p.wood, stone: s.stone - p.stone, jobs: [...s.jobs, { target, level, start: now, end: now + p.seconds * 1000 }] }, stars: stars - p.stars };
}

/** The market: what `amount` of one resource becomes, and what is left of today's trade. */
export function tradeOf(s: CityState, give: CityResource, amount: number, cfg: CityConfig = CITY): { get: number; left: number } {
  const level = levelOf(s, 'market');
  const take: CityResource = give === 'wood' ? 'stone' : 'wood';
  const left = Math.max(0, gives(s, 'market', cfg) - s.traded);
  const get = Math.floor(amount * (cfg.buildings.market.rate?.[level - 1] ?? 0) + EPS);
  return { get: amount > 0 && amount <= left && amount <= s[give] && s[take] + get <= storageOf(s, cfg) ? get : 0, left };
}

export type CityStatus = 'locked' | 'available' | 'building' | 'active' | 'ready';

/** Where a building stands: closed, can be built, being worked on, working, or ready for its next level. */
export function statusOf(s: CityState, kind: CityKind, stars: number, cfg: CityConfig = CITY): CityStatus {
  if (s.jobs.some((j) => j.target === kind)) return 'building';
  const no = obstacles(s, kind, stars, cfg);
  if (!levelOf(s, kind)) return no.includes('hall') || no.includes('needs') ? 'locked' : 'available';
  return no.length ? 'active' : 'ready';
}

/**
 * What to aim for next, so there is always something: what the next town hall asks for, then a
 * new district, then the hall itself; and past the last hall, whatever is still open.
 */
export function nextGoal(s: CityState, cfg: CityConfig = CITY): CityTarget {
  const hall = priceOf('hall', nextLevel(s, 'hall'), cfg);
  const pending = (t: CityTarget) => s.jobs.some((j) => j.target === t);
  if (hall && !pending('hall')) {
    const short = Object.entries(hall.needs ?? {}).filter(([k, n]) => levelOf(s, k as CityKind) < n! && !pending(k as CityKind));
    // Before the next hall, the districts this one opened: somewhere to put what comes with it.
    if (!short.length) return s.land < levelOf(s, 'hall') - 1 && !pending('land') ? 'land' : 'hall';
    // The furthest behind first, so the city grows evenly.
    return short.sort((a, b) => levelOf(s, a[0] as CityKind) - a[1]! - (levelOf(s, b[0] as CityKind) - b[1]!))[0]![0] as CityKind;
  }
  const open = kinds(cfg).filter((k) => !pending(k) && !obstacles(s, k, Infinity, cfg).some((o) => o === 'hall' || o === 'needs' || o === 'max'));
  return open.sort((a, b) => priceOf(a, levelOf(s, a) + 1, cfg)!.stars - priceOf(b, levelOf(s, b) + 1, cfg)!.stars)[0] ?? 'land';
}
