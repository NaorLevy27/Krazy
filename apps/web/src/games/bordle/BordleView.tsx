import { LIVES, neighborsOf, type BordleMove, type BordlePuzzle, type BordleState } from '@krazy/game-bordle';
import { byId, globeFeatures } from '@krazy/geo';
import { geoArea, geoAzimuthalEqualArea, geoPath } from 'd3-geo';
import { useMemo } from 'react';

type Shape = NonNullable<ReturnType<ReturnType<typeof globeFeatures>['get']>>;
import type { GameViewProps } from '../../app/views';
import { CountryInput } from '../geo/CountryInput';
import { GameTools } from '../shared/GameTools';
import './bordle.css';

const W = 320;
const H = 260;
const LABEL_SIZE = 8.5;

type Geometry = Shape['geometry'];

/** The largest polygon of a country (its mainland), measured on the sphere. */
function mainland(g: Geometry): Geometry {
  if (g.type !== 'MultiPolygon') return g;
  let best = g.coordinates[0]!;
  let bestArea = -1;
  for (const coordinates of g.coordinates) {
    const a = geoArea({ type: 'Polygon', coordinates });
    if (a > bestArea) [best, bestArea] = [coordinates, a];
  }
  return { type: 'Polygon', coordinates: best } as Geometry;
}

interface Placed {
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
function placeLabels(
  anchors: { id: string; at: [number, number]; area: number }[],
  name: (id: string) => string,
  avoid: [[number, number], [number, number]] | null,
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

export function BordleView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<BordlePuzzle, BordleState, BordleMove>) {
  const answer = byId.get(puzzle.answer)!;
  const near = neighborsOf(puzzle);
  const lives = LIVES[puzzle.difficulty];
  const showSlots = puzzle.difficulty <= 3;
  const over = disabled;

  const { shapes, labels } = useMemo(() => {
    const features = globeFeatures();
    // Frame the main landmass of each country: France's territory in South America would
    // otherwise pull the whole map out to the Atlantic.
    const focus = [puzzle.answer, ...near]
      .map((id) => features.get(id))
      .filter((f): f is Shape => !!f)
      .map((f) => ({ ...f, geometry: mainland(f.geometry) }));
    const proj = geoAzimuthalEqualArea()
      .rotate([-answer.lon, -answer.lat])
      .clipAngle(70)
      .fitExtent([[10, 10], [W - 10, H - 10]], { type: 'FeatureCollection', features: focus });
    const path = geoPath(proj);
    const shapes = [...features].map(([id, f]) => ({ id, d: path(f) ?? '' })).filter((s) => s.d);
    // Each label sits on the country's main landmass (France's is in Europe, not in
    // South America), and its size on the projected map decides who gets the best spot.
    const anchors = near
      .map((id) => {
        const f = features.get(id);
        if (!f) {
          const c = byId.get(id)!;
          const p = proj([c.lon, c.lat]);
          return p ? { id, at: p as [number, number], area: 0 } : null;
        }
        const best = mainland(f.geometry);
        const at = path.centroid(best);
        return Number.isFinite(at[0]) ? { id, at: at as [number, number], area: path.area(f) } : null;
      })
      .filter((x): x is { id: string; at: [number, number]; area: number } => !!x);
    // Labels keep off the country in the middle: dark text on its dark fill is unreadable.
    const target = features.get(puzzle.answer);
    const avoid = target ? (path.bounds(mainland(target.geometry)) as [[number, number], [number, number]]) : null;
    const labels = placeLabels(anchors, (id) => byId.get(id)!.he, avoid);
    return { shapes, labels };
  }, [puzzle.answer, near, answer.lon, answer.lat]);

  const shown = (id: string) => state.found.includes(id) || over;

  return (
    <div className="pz bd">
      <div className="bd__head">
        <h2 className="bd__name">{answer.he}</h2>
        <p className="bd__count">
          נמצאו <b>{state.found.length}</b> מתוך <b>{near.length}</b> שכנות
        </p>
        <p className="bd__lives" aria-label={`נשארו ${lives - state.wrong.length} לבבות`}>
          {Array.from({ length: lives }, (_, i) => (
            <span key={i} className={i < lives - state.wrong.length ? 'is-on' : ''}>
              ♥
            </span>
          ))}
        </p>
      </div>
      <div className="pz__stage">
        <svg className="bd__map" viewBox={`0 0 ${W} ${H}`} aria-label={`מפה של ${answer.he} ושכנותיה`}>
          <rect width={W} height={H} rx="18" className="bd__sea" />
          {shapes.map(({ id, d }) => {
            const cls =
              id === puzzle.answer
                ? 'is-target'
                : near.includes(id)
                  ? state.found.includes(id)
                    ? 'is-found'
                    : over
                      ? 'is-missed'
                      : showSlots
                        ? 'is-slot'
                        : ''
                  : '';
            return <path key={id} d={d} className={`bd__land ${cls}`} />;
          })}
          {near.map((id) => {
            const l = labels.get(id);
            if (!l || !shown(id)) return null;
            return (
              <g key={id}>
                {l.moved && <line x1={l.anchor[0]} y1={l.anchor[1]} x2={l.x} y2={l.y + (l.y > l.anchor[1] ? -5 : 5)} className="bd__leader" />}
                <text x={l.x} y={l.y} fontSize={LABEL_SIZE} className={`bd__label ${state.found.includes(id) ? '' : 'is-missed'}`}>
                  {byId.get(id)!.he}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="bd__chips">
        {near.filter(shown).map((id) => (
          <li key={id} className={state.found.includes(id) ? (state.given.includes(id) ? 'is-given' : 'is-found') : 'is-missed'}>
            {byId.get(id)!.he}
          </li>
        ))}
        {state.wrong.map((id) => (
          <li key={id} className="is-wrong">
            {byId.get(id)!.he}
          </li>
        ))}
      </ul>
      {!over && !solved && (
        <CountryInput exclude={[puzzle.answer, ...state.found, ...state.wrong]} onPick={(id) => onMove({ kind: 'guess', id })} />
      )}
      <GameTools controls={{ ...controls, canUndo: false }} />
    </div>
  );
}
