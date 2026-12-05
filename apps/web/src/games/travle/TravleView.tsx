import { bestRoute, between, fitOf, maxGuesses, type Fit, type TravleMove, type TravlePuzzle, type TravleState } from '@krazy/game-travle';
import { byId, globeFeatures } from '@krazy/geo';
import { geoAzimuthalEqualArea, geoCentroid, geoPath } from 'd3-geo';
import { useMemo } from 'react';
import type { GameViewProps } from '../../app/views';
import { CountryInput } from '../geo/CountryInput';
import { LABEL_SIZE, mainland, placeLabels } from '../geo/mapLabels';
import { GameTools } from '../shared/GameTools';
import './travle.css';

const W = 320;
const H = 260;
const FIT_WORD: Record<Fit, string> = { path: 'על הדרך', near: 'קרוב', far: 'לא בכיוון' };

export function TravleView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<TravlePuzzle, TravleState, TravleMove>) {
  const from = byId.get(puzzle.start)!;
  const to = byId.get(puzzle.target)!;
  const need = between(puzzle);
  const over = disabled;
  // When the round ends without a route, show the one that uses the most of what she named.
  const missing = over && !solved ? bestRoute(puzzle, state).filter((id) => !state.guesses.includes(id) && !state.given.includes(id)) : [];
  const named = [...state.guesses, ...state.given];
  const left = maxGuesses(puzzle) - state.guesses.length;

  const { shapes, labels } = useMemo(() => {
    const features = globeFeatures();
    // Frame the two ends and the shortest route between them.
    const route = bestRoute(puzzle, { guesses: [], given: [], moves: 0, hintsUsed: 0 });
    const focus = [puzzle.start, puzzle.target, ...route]
      .map((id) => features.get(id))
      .filter((f): f is NonNullable<typeof f> => !!f)
      .map((f) => ({ ...f, geometry: mainland(f.geometry) }));
    const [lon, lat] = geoCentroid({ type: 'FeatureCollection', features: focus });
    const proj = geoAzimuthalEqualArea()
      .rotate([-lon, -lat])
      .clipAngle(80)
      .fitExtent([[14, 14], [W - 14, H - 14]], { type: 'FeatureCollection', features: focus });
    const path = geoPath(proj);
    const shapes = [...features].map(([id, f]) => ({ id, d: path(f) ?? '' })).filter((s) => s.d);
    const show = [puzzle.start, puzzle.target, ...named, ...missing];
    const anchors = show
      .map((id) => {
        const f = features.get(id);
        if (!f) return null;
        const at = path.centroid(mainland(f.geometry));
        return Number.isFinite(at[0]) ? { id, at: at as [number, number], area: id === puzzle.start || id === puzzle.target ? 1e9 : path.area(f) } : null;
      })
      .filter((x): x is { id: string; at: [number, number]; area: number } => !!x);
    return { shapes, labels: placeLabels(anchors, (id) => byId.get(id)!.he, null, W, H) };
  }, [puzzle, named.join(), missing.join()]);

  const classOf = (id: string) => {
    if (id === puzzle.start || id === puzzle.target) return 'is-end';
    if (state.given.includes(id)) return 'is-given';
    if (state.guesses.includes(id)) return `is-${fitOf(puzzle, id)}`;
    if (missing.includes(id)) return 'is-missed';
    return '';
  };

  return (
    <div className="pz tv-route">
      <div className="tr__head">
        <h2 className="tr__title">
          <span>{from.he}</span>
          <span className="tr__arrow" aria-label="אל">
            ←
          </span>
          <span>{to.he}</span>
        </h2>
        <p className="tr__sub">
          {need === 1 ? 'מדינה אחת לפחות באמצע' : `${need} מדינות לפחות באמצע`} · {over ? (solved ? 'הגעת!' : 'נגמרו הניחושים') : `נשארו ${left} ניחושים`}
        </p>
      </div>
      <div className="pz__stage">
        <svg className="tr__map" viewBox={`0 0 ${W} ${H}`} aria-label={`מפה: מ${from.he} אל ${to.he}`}>
          <rect width={W} height={H} rx="18" className="tr__sea" />
          {shapes.map(({ id, d }) => (
            <path key={id} d={d} className={`tr__land ${classOf(id)}`} />
          ))}
          {[...labels].map(([id, l]) => (
            <g key={id}>
              {l.moved && <line x1={l.anchor[0]} y1={l.anchor[1]} x2={l.x} y2={l.y + (l.y > l.anchor[1] ? -5 : 5)} className="tr__leader" />}
              <text x={l.x} y={l.y} fontSize={LABEL_SIZE} className={`tr__label ${classOf(id)}`}>
                {byId.get(id)!.he}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <ul className="tr__chips" aria-label="המדינות שכתבת">
        {state.guesses.map((id) => {
          const fit = fitOf(puzzle, id);
          return (
            <li key={id} className={`is-${fit}`} title={FIT_WORD[fit]}>
              {byId.get(id)!.he}
            </li>
          );
        })}
        {state.given.map((id) => (
          <li key={id} className="is-given" title="מרמז">
            {byId.get(id)!.he}
          </li>
        ))}
      </ul>
      {!over && <CountryInput exclude={[puzzle.start, puzzle.target, ...named]} onPick={(id) => onMove({ kind: 'guess', id })} />}
      {!over && (
        <p className="tr__legend" aria-hidden="true">
          <span className="is-path">על הדרך</span>
          <span className="is-near">קרוב</span>
          <span className="is-far">לא בכיוון</span>
        </p>
      )}
      <GameTools controls={{ ...controls, canUndo: false }} />
    </div>
  );
}
