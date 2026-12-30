import { isPinching } from '../shared/pinchZoom';
import { closenessKm, type GlobleMove, type GloblePuzzle, type GlobleState } from '@krazy/game-globle';
import { byId, globeFeatures } from '@krazy/geo';
import { geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameViewProps } from '../../app/views';
import { CountryInput } from '../geo/CountryInput';
import { GameTools } from '../shared/GameTools';
import './globle.css';

const SIZE = 300;

/** Pale yellow for far, hot red for touching: both stand out from the land and the sea. */
function heat(km: number): string {
  const t = Math.max(0, Math.min(1, 1 - km / 5000)) ** 1.6;
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${mix(255, 232)}, ${mix(238, 26)}, ${mix(176, 58)})`;
}

const fmtKm = (km: number) => (km === 0 ? 'שכנה!' : `${km.toLocaleString('he-IL')} ק״מ`);

export function GlobleView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<GloblePuzzle, GlobleState, GlobleMove>) {
  const features = useMemo(() => globeFeatures(), []);
  const [rot, setRot] = useState<[number, number]>([-35, -20]);
  const drag = useRef<{ x: number; y: number; rot: [number, number] } | null>(null);

  // Turn the globe to face the latest guess.
  const lastId = state.guesses[state.guesses.length - 1];
  useEffect(() => {
    const c = lastId ? byId.get(lastId) : undefined;
    if (c) setRot([-c.lon, -c.lat]);
  }, [lastId]);

  const path = useMemo(() => geoPath(geoOrthographic().scale(SIZE / 2 - 4).translate([SIZE / 2, SIZE / 2]).rotate([rot[0], rot[1]]).clipAngle(90)), [rot]);
  const guessed = useMemo(() => new Map(state.guesses.map((id) => [id, closenessKm(puzzle, id)])), [state.guesses, puzzle]);
  const sorted = [...guessed].sort((a, b) => a[1] - b[1]);

  return (
    <div className="pz gl">
      <div className="pz__stage">
        <svg
          className="gl__globe"
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          onPointerDown={(e) => {
            (e.target as Element).setPointerCapture?.(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, rot };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            if (isPinching()) {
              drag.current = null;
              return;
            }
            setRot([d.rot[0] + (e.clientX - d.x) * 0.45, Math.max(-80, Math.min(80, d.rot[1] - (e.clientY - d.y) * 0.45))]);
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <path d={path({ type: 'Sphere' }) ?? ''} className="gl__sea" />
          <path d={path(geoGraticule10()) ?? ''} className="gl__grid" />
          {[...features].map(([id, f]) => {
            const km = guessed.get(id);
            const fill = id === puzzle.answer && solved ? 'var(--rose-ink)' : km !== undefined ? heat(km) : undefined;
            return <path key={id} d={path(f) ?? ''} className="gl__land" style={fill ? { fill } : undefined} />;
          })}
        </svg>
      </div>
      {puzzle.cap !== undefined && !disabled && <p className="gl__left">גרסה קצרה: {puzzle.cap - state.guesses.length === 1 ? 'נשאר ניחוש אחד' : `נשארו ${puzzle.cap - state.guesses.length} ניחושים`}</p>}
      <ul className="gl__list">
        {sorted.length === 0 && <li className="gl__empty">כל ניחוש נצבע על הגלובוס. מתחילים במדינה כלשהי.</li>}
        {sorted.map(([id, km]) => (
          <li key={id} className={id === puzzle.answer ? 'is-right' : ''}>
            <i style={{ background: id === puzzle.answer ? 'var(--rose-ink)' : heat(km) }} />
            <span>{byId.get(id)!.he}</span>
            <b>{id === puzzle.answer ? 'נמצאה!' : fmtKm(km)}</b>
          </li>
        ))}
      </ul>
      {!disabled && <CountryInput exclude={state.guesses} filter={(c) => c.globe} onPick={(id) => onMove({ kind: 'guess', id })} />}
      <GameTools undo={false} controls={controls} />
    </div>
  );
}
