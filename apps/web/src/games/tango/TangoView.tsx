import { N, violations, type TangoMove, type TangoPuzzle, type TangoState, type Value } from '@krazy/game-tango';
import { useMemo } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import './tango.css';

export function TangoView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<TangoPuzzle, TangoState, TangoMove>) {
  const bad = useMemo(() => violations(puzzle, state), [puzzle, state]);
  const cell = 100 / N;

  return (
    <div className="pz">
      <p className="pz__rule">שלוש שמשות ושלושה ירחים בכל שורה וטור, בלי שלושה ברצף</p>
      <div className="pz__stage">
        <div className={`pz__board tg ${solved ? 'is-solved' : ''}`} dir="ltr" style={{ gridTemplateColumns: `repeat(${N}, 1fr)`, gridTemplateRows: `repeat(${N}, 1fr)` }}>
          {state.values.map((v, i) => {
            const given = puzzle.givens[i] !== 0;
            return (
              <button
                key={i}
                className={`pz__cell tg__cell ${given ? 'is-given' : ''} ${bad.has(i) ? 'is-bad' : ''}`}
                onClick={() => !disabled && onMove({ kind: 'cycle', cell: i })}
                disabled={given}
                aria-label={`משבצת ${i + 1}: ${v === 1 ? 'שמש' : v === 2 ? 'ירח' : 'ריקה'}`}
              >
                <Symbol value={v} />
              </button>
            );
          })}
          {puzzle.signs.map((s) => {
            const horizontal = s.b === s.a + 1;
            const r = Math.floor(s.a / N), c = s.a % N;
            const left = horizontal ? (c + 1) * cell : (c + 0.5) * cell;
            const top = horizontal ? (r + 0.5) * cell : (r + 1) * cell;
            return (
              <span key={`${s.a}-${s.b}`} className="tg__sign" style={{ left: `${left}%`, top: `${top}%` }} aria-label={s.same ? 'זהים' : 'שונים'}>
                {s.same ? '=' : '×'}
              </span>
            );
          })}
        </div>
      </div>
      <GameTools controls={controls} />
    </div>
  );
}

function Symbol({ value }: { value: Value }) {
  if (value === 1) {
    return (
      <svg className="tg__sym" viewBox="0 0 24 24" aria-hidden="true">
        <g stroke="#E2A64B" strokeWidth="1.8" strokeLinecap="round">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <path key={a} d="M12 2.6v2.6" transform={`rotate(${a} 12 12)`} />
          ))}
        </g>
        <circle cx="12" cy="12" r="5.2" fill="#F0CF8E" stroke="#E2A64B" strokeWidth="1.4" />
      </svg>
    );
  }
  if (value === 2) {
    return (
      <svg className="tg__sym" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M15.5 4.5a8 8 0 1 0 4 12.8A6.5 6.5 0 0 1 15.5 4.5z" fill="#B39CD0" stroke="#8C76AE" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    );
  }
  return null;
}
