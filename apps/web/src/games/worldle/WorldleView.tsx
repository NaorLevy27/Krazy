import { byId } from '@krazy/geo';
import { feedback, MAX_GUESSES, type WorldleMove, type WorldlePuzzle, type WorldleState } from '@krazy/game-worldle';
import type { GameViewProps } from '../../app/views';
import { CountryInput } from '../geo/CountryInput';
import { GameTools } from '../shared/GameTools';
import './worldle.css';

const fmtKm = (km: number) => `${km.toLocaleString('he-IL')} ק״מ`;

export function WorldleView({ puzzle, state, onMove, disabled, controls }: GameViewProps<WorldlePuzzle, WorldleState, WorldleMove>) {
  const answer = byId.get(puzzle.answer)!;
  const over = disabled;
  const name = [...answer.he];
  let shown = 0;

  return (
    <div className="pz wd">
      <div className="pz__stage">
        <div className="wd__card">
          <svg viewBox="0 0 100 100" className="wd__shape" aria-label="צללית של מדינה">
            <path d={answer.shape} />
          </svg>
        </div>
      </div>
      {(state.revealed > 0 || over) && (
        <p className="wd__letters" aria-label="אותיות שנחשפו">
          {name.map((ch, i) => {
            if (ch === ' ') return <span key={i} className="wd__space" />;
            const show = over || shown++ < state.revealed;
            return (
              <span key={i} className="wd__letter">
                {show ? ch : ''}
              </span>
            );
          })}
        </p>
      )}
      <ol className="wd__rows">
        {Array.from({ length: MAX_GUESSES }, (_, i) => {
          const id = state.guesses[i];
          if (!id) return <li key={i} className="wd__row is-empty" />;
          const f = feedback(puzzle, id);
          const right = id === puzzle.answer;
          return (
            <li key={i} className={`wd__row ${right ? 'is-right' : ''}`}>
              <span className="wd__name">{f.country.he}</span>
              <span className="wd__km">{right ? '🎉' : fmtKm(f.km)}</span>
              <span className="wd__dir" aria-label={right ? 'כאן' : `כיוון ${Math.round(f.bearing)} מעלות`}>
                {right ? '✓' : <span style={{ transform: `rotate(${f.bearing}deg)` }}>↑</span>}
              </span>
              <span className="wd__pct">{f.proximity}%</span>
            </li>
          );
        })}
      </ol>
      {!over && <CountryInput exclude={state.guesses} onPick={(id) => onMove({ kind: 'guess', id })} />}
      <GameTools controls={{ ...controls, canUndo: false }} />
    </div>
  );
}
