import type { PairsMove, PairsPuzzle, PairsState } from '@krazy/game-pairs';
import { useEffect, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import './pairs.css';

export function PairsView({ puzzle, state, onMove, disabled, controls }: GameViewProps<PairsPuzzle, PairsState, PairsMove>) {
  // A missed pair stays up for a moment, then turns back on screen.
  const [missHidden, setMissHidden] = useState(false);
  const missKey = state.open.length === 2 ? state.open.join() : '';
  useEffect(() => {
    setMissHidden(false);
    if (!missKey) return;
    const t = window.setTimeout(() => setMissHidden(true), 900);
    return () => window.clearTimeout(t);
  }, [missKey, state.moves]);

  const up = (i: number) => state.matched.includes(i) || (state.open.includes(i) && !(missKey && missHidden));

  return (
    <div className="pz pr">
      <p className="pz__rule">
        זוגות: {state.matched.length / 2} מתוך {puzzle.cards.length / 2} · מהלכים {state.moves}
      </p>
      <div className="pz__stage">
        <div className="pr__grid" style={{ '--cols': puzzle.cols, '--rows': puzzle.rows } as CSSProperties}>
          {puzzle.cards.map((symbol, i) => (
            <button
              key={i}
              className={`pr__card ${up(i) ? 'is-up' : ''} ${state.matched.includes(i) ? 'is-matched' : ''} ${missKey && state.open.includes(i) && !missHidden ? 'is-miss' : ''}`}
              onClick={() => !disabled && onMove({ kind: 'flip', cell: i })}
              aria-label={up(i) ? symbol : 'קלף הפוך'}
            >
              <span className="pr__inner">
                <span className="pr__back" />
                <span className="pr__face">{symbol}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <GameTools controls={{ ...controls, canUndo: false }} />
    </div>
  );
}
