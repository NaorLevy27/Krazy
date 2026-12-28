import { geoDistance } from 'd3-geo';
import type { Feature, Geometry } from 'geojson';
import { feature } from 'topojson-client';
import { ALIASES, regionName } from './known';
import type { Topology } from 'topojson-specification';
import countriesData from '../data/countries.json';
import worldData from '../data/world.json';

export interface Country {
  /** ISO 3166 numeric code. */
  readonly id: string;
  readonly he: string;
  readonly en: string;
  readonly lon: number;
  readonly lat: number;
  /** km². */
  readonly area: number;
  /** Silhouette path in a 100×100 box; empty for countries that are never answers. */
  readonly shape: string;
  /** Offered as a daily answer. */
  readonly answer: boolean;
  /** Present on the 1:110m globe. */
  readonly globe: boolean;
  /** Ids of the countries it shares a land border with. */
  readonly neighbors: readonly string[];
}

export const COUNTRIES = countriesData as readonly Country[];
export const ANSWERS = COUNTRIES.filter((c) => c.answer);
export const byId = new Map(COUNTRIES.map((c) => [c.id, c]));

const EARTH_KM = 6371;

/** Great-circle distance between two countries' centres, in km. */
export function distanceKm(a: Country, b: Country): number {
  return Math.round(geoDistance([a.lon, a.lat], [b.lon, b.lat]) * EARTH_KM);
}

/** Compass bearing from a to b, in degrees clockwise from north. */
export function bearing(a: Country, b: Country): number {
  const rad = Math.PI / 180;
  const φ1 = a.lat * rad, φ2 = b.lat * rad, Δλ = (b.lon - a.lon) * rad;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

/** Closeness as Worldle shows it: 100% on target, 0% at the far side of the world. */
export const proximity = (km: number) => Math.round(Math.max(0, 1 - km / 20000) * 100);

let featuresCache: Map<string, Feature<Geometry>> | null = null;
/** Country outlines on the 1:110m globe, by id. */
export function globeFeatures(): Map<string, Feature<Geometry>> {
  if (featuresCache) return featuresCache;
  const topo = worldData as unknown as Topology;
  const fc = feature(topo, topo.objects.countries!) as unknown as { features: Feature<Geometry>[] };
  featuresCache = new Map(fc.features.filter((f) => f.id !== undefined).map((f) => [String(f.id), f]));
  return featuresCache;
}

/** Land the outline data has without a country's number, so a map can draw it as land and not as a hole of sea. */
export function otherLand(): readonly Feature<Geometry>[] {
  const topo = worldData as unknown as Topology;
  return (feature(topo, topo.objects.countries!) as unknown as { features: Feature<Geometry>[] }).features.filter((f) => f.id === undefined);
}

function points(id: string): [number, number][] {
  const f = globeFeatures().get(id);
  if (!f) return [];
  const g = f.geometry;
  const rings = g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : [];
  return rings.flat() as [number, number][];
}

const borderCache = new Map<string, number>();
/** Shortest distance between two countries' borders, in km: 0 for neighbours. */
export function borderKm(a: Country, b: Country): number {
  if (a.id === b.id) return 0;
  const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`;
  const hit = borderCache.get(key);
  if (hit !== undefined) return hit;
  const pa = points(a.id), pb = points(b.id);
  let best = Infinity;
  if (pa.length && pb.length) {
    for (const p of pa) for (const q of pb) best = Math.min(best, geoDistance(p, q));
  } else best = geoDistance([a.lon, a.lat], [b.lon, b.lat]);
  const km = Math.round(best * EARTH_KM);
  // Shared borders come out a few km apart at this scale.
  const out = km < 15 ? 0 : km;
  borderCache.set(key, out);
  return out;
}

/** Finds a country by what a player typed: Hebrew name, ignoring spaces, hyphens and geresh. */
export function findCountry(text: string): Country | undefined {
  const want = cleanName(text);
  return want ? COUNTRIES.find((c) => namesOf(c).includes(want)) : undefined;
}

/** For comparing names: no spaces, hyphens, geresh or final letters, and doubled ו/י as one. */
export const cleanName = (s: string) =>
  s
    .replace(/[\s\-־׳'"״`’]/g, '')
    .replace(/[ךםןףץ]/g, (ch) => ({ ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' })[ch]!)
    .replace(/וו/g, 'ו')
    .replace(/יי/g, 'י')
    .toLowerCase();

const namesCache = new Map<string, readonly string[]>();
export function namesOf(c: Country): readonly string[] {
  let names = namesCache.get(c.id);
  if (!names) namesCache.set(c.id, (names = [c.he, ...(ALIASES[c.id] ?? [])].map(cleanName)));
  return names;
}

/** Suggestions for what was typed: whole names first, then beginnings, then anywhere in the name. */
export function searchCountries(text: string, pool: readonly Country[] = COUNTRIES, limit = 5): { country: Country; exact: boolean }[] {
  const q = cleanName(text);
  if (!q) return [];
  const rank = (c: Country) => {
    const names = namesOf(c);
    if (names.includes(q)) return 0;
    if (names[0]!.startsWith(q)) return 1;
    if (names.some((n) => n.startsWith(q))) return 2;
    return names[0]!.includes(q) ? 3 : 9;
  };
  return pool
    .map((country) => ({ country, r: rank(country) }))
    .filter((x) => x.r < 9)
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map((x) => ({ country: x.country, exact: x.r === 0 }));
}

export const WORLD = worldData as unknown as Topology;

/** A rough region, in Hebrew, for nudges: "it's in Europe", never the country. */
export function regionOf(c: Pick<Country, 'lon' | 'lat'> & { readonly id?: string }): string {
  const named = c.id && regionName(c.id);
  if (named) return named;
  const { lon, lat } = c;
  if (lon < -30) return lat > 23 ? 'צפון אמריקה' : lat > 7 ? 'מרכז אמריקה והקריביים' : 'דרום אמריקה';
  if (lat < -10 && lon > 110) return 'אוקיאניה';
  if (lon > 150 || (lon > 120 && lat < -5)) return 'אוקיאניה';
  if (lat > 35 && lon < 45) return 'אירופה';
  if (lon >= 34 && lon <= 63 && lat >= 12 && lat <= 42) return 'המזרח התיכון';
  if (lon < 52 && lat < 37) return 'אפריקה';
  return 'אסיה';
}

/** How big, in words. */
export function sizeWord(area: number): string {
  return area > 1_000_000 ? 'גדולה מאוד' : area > 300_000 ? 'גדולה' : area > 50_000 ? 'בגודל בינוני' : 'קטנה';
}
export * from './facts';
export * from './known';

/** Three clues that each add something: the region, the size, then how many neighbours it has. */
export function countryClue(id: string, level = 0): string {
  const c = byId.get(id)!;
  if (level === 0) return `המדינה נמצאת באזור: ${regionOf(c)}.`;
  if (level === 1) return `באזור ${regionOf(c)}, והיא ${sizeWord(c.area)}.`;
  const n = c.neighbors.length;
  const borders = n === 0 ? 'אין לה גבול יבשתי עם אף מדינה' : n === 1 ? 'יש לה גבול יבשתי עם מדינה אחת בלבד' : `יש לה גבול יבשתי עם ${n} מדינות`;
  return `${borders}. השם שלה מתחיל באות ${[...c.he.replace(/^ה(?=פיליפינים|רפובליקה)/, '')][0]}.`;
}
