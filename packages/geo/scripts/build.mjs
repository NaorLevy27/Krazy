// Builds data/countries.json and data/world.json from Natural Earth (via world-atlas).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { HE, NOT_ANSWERS } from './names.mjs';
const require = createRequire('/tmp/geo/');
const { feature, neighbors } = require('topojson-client');
const { presimplify, simplify, quantile } = require('topojson-simplify');
const d3 = require('d3-geo');

const topo50 = JSON.parse(readFileSync('/tmp/geo/node_modules/world-atlas/countries-50m.json', 'utf8'));
const topo110 = JSON.parse(readFileSync('/tmp/geo/node_modules/world-atlas/countries-110m.json', 'utf8'));
const simple = simplify(presimplify(topo50), 0.0006);
const f50 = feature(simple, simple.objects.countries).features;
const in110 = new Set(feature(topo110, topo110.objects.countries).features.map((f) => f.id));

// Land neighbours from shared arcs in the full 1:50m topology.
const geoms = topo50.objects.countries.geometries;
const near = new Map();
neighbors(geoms).forEach((list, i) => {
  const id = geoms[i].id;
  if (id === undefined) return;
  const set = near.get(id) ?? new Set();
  for (const j of list) if (geoms[j].id !== undefined && geoms[j].id !== id) set.add(geoms[j].id);
  near.set(id, set);
});

const countries = [];
for (const f of f50) {
  const he = HE[f.id];
  if (!he) continue;
  const [lon, lat] = d3.geoCentroid(f);
  const area = d3.geoArea(f) * 6371 ** 2;
  // Silhouette: the country alone, in an equal-area projection fitted to a 100×100 box.
  const proj = d3.geoAzimuthalEqualArea().rotate([-lon, -lat]).fitExtent([[2, 2], [98, 98]], f);
  const path = d3.geoPath(proj);
  path.digits?.(1);
  const answer = !NOT_ANSWERS.has(f.id) && area > 2500 && in110.has(f.id);
  const shape = answer ? path(f).replace(/\d+\.\d+/g, (x) => String(Math.round(+x))).replace(/L(-?\d+),(-?\d+)(?=L\1,\2)/g, '') : '';
  countries.push({ id: f.id, he, en: f.properties.name, lon: +lon.toFixed(2), lat: +lat.toFixed(2), area: Math.round(area), shape, answer, globe: in110.has(f.id), neighbors: [] });
}
// Some codes cover several features (Australia and its reef islets): keep the largest.
const unique = new Map();
for (const c of countries) if (!unique.has(c.id) || unique.get(c.id).area < c.area) unique.set(c.id, c);
countries.length = 0;
countries.push(...unique.values());
const known = new Set(countries.map((c) => c.id));
const byId = new Map(countries.map((c) => [c.id, c]));
// Overseas territories (French Guiana) are not what a player means by a border.
const close = (a, b) => d3.geoDistance([a.lon, a.lat], [b.lon, b.lat]) * 6371 < 6000;
for (const c of countries) c.neighbors = [...(near.get(c.id) ?? [])].filter((id) => known.has(id) && close(c, byId.get(id))).sort();
countries.sort((a, b) => a.he.localeCompare(b.he, 'he'));
writeFileSync('data/countries.json', JSON.stringify(countries));
writeFileSync('data/world.json', JSON.stringify(topo110));
console.log(countries.length, 'countries,', countries.filter((c) => c.answer).length, 'answers', countries.filter((c) => c.globe).length, 'on globe');
const missing = Object.keys(HE).filter((id) => !f50.some((f) => f.id === id));
console.log('names without shapes', missing);
