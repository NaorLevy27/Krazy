import type { globeFeatures } from '@krazy/geo';
import { geoArea } from 'd3-geo';

/* Shared by the map games (Bordle, דרכון): which part of a country to frame, and where its
   name goes so every name can be read. */

export const LABEL_SIZE = 10.5;

type Geometry = NonNullable<ReturnType<ReturnType<typeof globeFeatures>['get']>>['geometry'];

/** The largest polygon of a country (its mainland), measured on the sphere. */
export function mainland(g: Geometry): Geometry {
  if (g.type !== 'MultiPolygon') return g;
  let best = g.coordinates[0]!;
  let bestArea = -1;
  for (const coordinates of g.coordinates) {
    const a = geoArea({ type: 'Polygon', coordinates });
    if (a > bestArea) [best, bestArea] = [coordinates, a];
  }
  return { type: 'Polygon', coordinates: best } as Geometry;
}

export interface Placed {
  x: number;
  y: number;
  anchor: [number, number];
  /** Pushed away from its country to stay clear of another label: drawn with a leader line. */
  moved: boolean;
}

/**
 * Puts every label where it can be read: biggest countries first, each at its landmass
 * centre if that spot is free, otherwise at the nearest free spot around it, inside the map.
 */
export function placeLabels(
  anchors: { id: string; at: [number, number]; area: number }[],
  name: (id: string) => string,
  avoid: [[number, number], [number, number]] | null,
  W: number,
  H: number,
): Map<string, Placed> {
  const out = new Map<string, Placed>();
  const boxes: [number, number, number, number][] = avoid ? [[avoid[0][0], avoid[0][1], avoid[1][0], avoid[1][1]]] : [];
  const h = LABEL_SIZE + 3;
  const steps: [number, number][] = [[0, 0]];
  for (const d of [1, 2, 3, 4]) steps.push([0, -h * d], [0, h * d], [-h * 2 * d, -h * d], [h * 2 * d, -h * d], [-h * 2 * d, h * d], [h * 2 * d, h * d]);
  for (const a of [...anchors].sort((x, y) => y.area - x.area)) {
    const w = name(a.id).length * LABEL_SIZE * 0.55 + 6;
    let chosen: [number, number] | null = null;
    for (const [dx, dy] of steps) {
      const x = Math.min(W - 6 - w / 2, Math.max(6 + w / 2, a.at[0] + dx));
      const y = Math.min(H - 8, Math.max(10, a.at[1] + dy));
      const box: [number, number, number, number] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
      if (!boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) {
        chosen = [x, y];
        boxes.push(box);
        break;
      }
    }
    const [x, y] = chosen ?? a.at;
    out.set(a.id, { x, y, anchor: a.at, moved: Math.hypot(x - a.at[0], y - a.at[1]) > h * 1.2 });
  }
  return out;
}

