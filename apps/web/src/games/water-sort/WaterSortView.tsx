import { CAPACITY, pourAmount, type WaterMove, type WaterPuzzle, type WaterState } from '@krazy/game-water-sort';
import { useState } from 'react';
import type { GameViewProps } from '../../app/views';
import { COLOR_MARKS, COLOR_NAMES, GAME_COLORS, GameTools, ToolButton } from '../shared/GameTools';
import './water-sort.css';

export function WaterSortView({ state, onMove, disabled, solved, controls }: GameViewProps<WaterPuzzle, WaterState, WaterMove>) {
  const [picked, setPicked] = useState<number | null>(null);
  const [shake, setShake] = useState<number | null>(null);

  const tap = (i: number) => {
    if (disabled) return;
    if (picked === null) {
      if (state.tubes[i]!.length) setPicked(i);
      return;
    }
    if (picked === i) {
      setPicked(null);
      return;
    }
    if (pourAmount(state.tubes[picked]!, state.tubes[i]!) > 0) {
      onMove({ kind: 'pour', from: picked, to: i });
      setPicked(null);
    } else {
      setShake(i);
      window.setTimeout(() => setShake(null), 380);
      // Tapping another full tube switches the selection to it.
      if (state.tubes[i]!.length) setPicked(i);
    }
  };

  const perRow = state.tubes.length > 7 ? Math.ceil(state.tubes.length / 2) : state.tubes.length;

  return (
    <div className="pz">
      <p className="pz__rule">נגיעה במבחנה ואז במבחנה אחרת כדי למזוג</p>
      <div className="pz__stage">
        <div className={`ws ${solved ? 'is-solved' : ''}`} style={{ gridTemplateColumns: `repeat(${perRow}, 1fr)` }}>
          {state.tubes.map((tube, i) => {
            const complete = tube.length === CAPACITY && tube.every((c) => c === tube[0]);
            return (
              <button
                key={i}
                className={`ws__tube ${picked === i ? 'is-picked' : ''} ${shake === i ? 'is-shake' : ''} ${complete ? 'is-complete' : ''} ${tube.length ? '' : 'is-empty'}`}
                onClick={() => tap(i)}
                aria-label={`מבחנה ${i + 1}: ${tube.length ? [...tube].reverse().map((c) => COLOR_NAMES[c]).join(', ') : 'ריקה'}`}
                aria-pressed={picked === i}
              >
                <span className="ws__glass">
                  {!tube.length && <small className="ws__free">ריק</small>}
                  {Array.from({ length: CAPACITY }, (_, slot) => {
                    const color = tube[slot];
                    return (
                      <span
                        key={slot}
                        className="ws__layer"
                        style={{ background: color === undefined ? 'transparent' : GAME_COLORS[color] }}
                      >
                        {color !== undefined && <i className="color-mark">{COLOR_MARKS[color]}</i>}
                      </span>
                    );
                  })}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <GameTools controls={controls}>
        <ToolButton label="מההתחלה" onClick={() => (setPicked(null), onMove({ kind: 'reset' }))} disabled={disabled || state.moves === 0}>
          ↺
        </ToolButton>
      </GameTools>
    </div>
  );
}
