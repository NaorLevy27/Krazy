import { LIVES, neighborsOf, type BordleMove, type BordlePuzzle, type BordleState } from '@krazy/game-bordle';
import { byId, globeFeatures } from '@krazy/geo';
import { geoAzimuthalEqualArea, geoPath } from 'd3-geo';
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

  const { shapes, labels } = useMemo(() => {
    const features = globeFeatures();
    const focus = [puzzle.answer, ...near].map((id) => features.get(id)).filter((f): f is Shape => !!f);
    const proj = geoAzimuthalEqualArea()
      .rotate([-answer.lon, -answer.lat])
      .clipAngle(70)
      .fitExtent([[10, 10], [W - 10, H - 10]], { type: 'FeatureCollection', features: focus });
    const path = geoPath(proj);
    const shapes = [...features].map(([id, f]) => ({ id, d: path(f) ?? '' })).filter((s) => s.d);
    const labels = new Map<string, [number, number]>();
    for (const id of near) {
      const f = features.get(id);
      const c = byId.get(id)!;
      const at = f ? path.centroid(f) : proj([c.lon, c.lat]);
      if (at && Number.isFinite(at[0])) labels.set(id, [at[0], at[1]]);
    }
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
            const at = labels.get(id);
            if (!at || !shown(id)) return null;
            return (
              <text key={id} x={at[0]} y={at[1]} className={`bd__label ${state.found.includes(id) ? '' : 'is-missed'}`}>
                {byId.get(id)!.he}
              </text>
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
