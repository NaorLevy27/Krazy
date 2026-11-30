import { describe, expect, it } from 'vitest';
import worldData from '../data/world.json';
import { ALL_REGION_IDS, CASPIAN_ONLY, ENCLAVED_BY, FEATURES_OF, LANDLOCKED, SEAS_OF, regionKeyOf, withPrep } from './facts';
import { byId, COUNTRIES } from './index';

type Geom = { id?: string; type: string; arcs: number[][] | number[][][] };
const geoms = (worldData as unknown as { objects: { countries: { geometries: Geom[] } } }).objects.countries.geometries;

/** Arcs used by one country only: coastline (or the shore of a closed sea). */
function hasCoast(id: string): boolean | null {
  const uses = new Map<number, number>();
  const flat = (g: Geom) => (g.type === 'Polygon' ? (g.arcs as number[][]).flat() : (g.arcs as number[][][]).flat(2));
  for (const g of geoms) for (const a of new Set(flat(g).map((i) => (i < 0 ? ~i : i)))) uses.set(a, (uses.get(a) ?? 0) + 1);
  const g = geoms.find((x) => x.id === id);
  if (!g) return null;
  return flat(g).some((i) => uses.get(i < 0 ? ~i : i) === 1);
}

describe('geography facts', () => {
  it('gives every country in the game a region', () => {
    for (const c of COUNTRIES) expect(regionKeyOf(c.id), c.en).toBeTruthy();
    for (const id of ALL_REGION_IDS) expect(byId.has(id), id).toBe(true);
  });

  it('only names countries that exist', () => {
    for (const id of [...SEAS_OF.keys(), ...FEATURES_OF.keys(), ...LANDLOCKED, ...Object.keys(ENCLAVED_BY)]) expect(byId.has(id), id).toBe(true);
  });

  it('never gives a landlocked country a sea, except the Caspian', () => {
    for (const id of LANDLOCKED) {
      const seas = SEAS_OF.get(id) ?? [];
      expect(seas.filter((s) => s !== 'caspian'), byId.get(id)!.en).toEqual([]);
      if (seas.includes('caspian')) expect(CASPIAN_ONLY.has(id)).toBe(true);
    }
  });

  it('agrees with the map: landlocked countries have no coastline, the rest do', () => {
    // Bosnia's 20 km of coast at Neum is real but too small for the 1:110m map.
    const tooSmallForTheMap = new Set(['070']);
    const wrong: string[] = [];
    for (const c of COUNTRIES) {
      if (tooSmallForTheMap.has(c.id)) continue;
      const coast = hasCoast(c.id);
      if (coast === null) continue;
      const land = LANDLOCKED.has(c.id) && !CASPIAN_ONLY.has(c.id);
      if (land === coast) wrong.push(`${c.en}: map says ${coast ? 'coast' : 'no coast'}`);
    }
    expect(wrong).toEqual([]);
  });

  it('lists a sea for every coastal country that borders one of the named seas', () => {
    for (const id of ['380', '792', '643', '484', '364', '818']) expect((SEAS_OF.get(id) ?? []).length, id).toBeGreaterThan(1);
  });

  it('folds the article into ב and ל', () => {
    expect(withPrep('ל', 'הוותיקן')).toBe('לוותיקן');
    expect(withPrep('ב', 'הרפובליקה הדמוקרטית של קונגו')).toBe('ברפובליקה הדמוקרטית של קונגו');
    expect(withPrep('ל', 'הולנד')).toBe('להולנד');
    expect(withPrep('מ', 'הוותיקן')).toBe('מהוותיקן');
  });
});
