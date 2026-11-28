import { geoDistance } from 'd3-geo';
import type { Feature, Geometry } from 'geojson';
import { feature } from 'topojson-client';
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
  const clean = (s: string) => s.replace(/[\s\-־׳'"״]/g, '');
  const want = clean(text);
  return COUNTRIES.find((c) => clean(c.he) === want);
}

export const WORLD = worldData as unknown as Topology;
