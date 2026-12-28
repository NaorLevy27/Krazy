import { LIVES, neighborsOf, type BordleMove, type BordlePuzzle, type BordleState } from '@krazy/game-bordle';
import { byId, globeFeatures, otherLand } from '@krazy/geo';
import { geoAzimuthalEqualArea, geoPath } from 'd3-geo';
import { LABEL_SIZE, mainland, placeLabels } from '../geo/mapLabels';
import { useMemo } from 'react';

type Shape = NonNullable<ReturnType<ReturnType<typeof globeFeatures>['get']>>;
import type { GameViewProps } from '../../app/views';
import { CountryInput } from '../geo/CountryInput';
import { GameTools } from '../shared/GameTools';
import './bordle.css';

const W = 320;
const H = 260;

export function BordleView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<BordlePuzzle, BordleState, BordleMove>) {
  const answer = byId.get(puzzle.answer)!;
  const near = neighborsOf(puzzle);
  const lives = LIVES[puzzle.difficulty];
  const showSlots = puzzle.difficulty <= 3;
  const over = disabled;

  const { shapes, labels, plain, tiny } = useMemo(() => {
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
    const labels = placeLabels(anchors, (id) => byId.get(id)!.he, avoid, W, H);
    // Countries too small for the outlines (Liechtenstein, San Marino): a ring where they are.
    const tiny = anchors.filter((a) => !features.has(a.id));
    const plain = otherLand().map((f) => path(f) ?? '').filter(Boolean);
    return { shapes, labels, plain, tiny };
  }, [puzzle.answer, near, answer.lon, answer.lat]);

  const shown = (id: string) => state.found.includes(id) || over;

  return (
    <div className="pz bd">
      <div className="bd__head">
        <h2 className="bd__name">{answer.he}</h2>
        <p className="bd__count">
          נמצאו <b>{state.found.length}</b> מתוך <b>{near.length}</b> שכנות
        </p>
        {!over && tiny.some((t) => !state.found.includes(t.id)) && <p className="bd__small">עיגול על המפה: מדינה זעירה</p>}
        {!puzzle.endless && <p className="bd__lives" aria-label={`נשארו ${lives - state.wrong.length} לבבות`}>
          {Array.from({ length: lives }, (_, i) => (
            <span key={i} className={i < lives - state.wrong.length ? 'is-on' : ''}>
              ♥
            </span>
          ))}
        </p>}
      </div>
      <div className="pz__stage">
        <svg className="bd__map" viewBox={`0 0 ${W} ${H}`} aria-label={`מפה של ${answer.he} ושכנותיה`}>
          <rect width={W} height={H} rx="18" className="bd__sea" />
          {plain.map((d) => (
            <path key={d} d={d} className="bd__land" />
          ))}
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
          {tiny.map(({ id, at }) => (
            <circle key={id} cx={at[0]} cy={at[1]} r={5} className={`bd__tiny ${state.found.includes(id) ? 'is-found' : over ? 'is-missed' : ''}`} />
          ))}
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
      <GameTools undo={false} controls={controls} />
    </div>
  );
}
