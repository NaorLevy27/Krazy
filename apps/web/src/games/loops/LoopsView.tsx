import { connectedTiles, E, N, S, W, type LoopsMove, type LoopsPuzzle, type LoopsState } from '@krazy/game-loops';
import { useMemo } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import './loops.css';

export function LoopsView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<LoopsPuzzle, LoopsState, LoopsMove>) {
  const { rows, cols } = puzzle;
  const linked = useMemo(() => connectedTiles(puzzle, state), [puzzle, state]);

  return (
    <div className="pz">
      <p className="pz__rule">נגיעה מסובבת אריח. כל קו צריך לפגוש קו</p>
      <div className="pz__stage">
        <div
          className={`pz__board lp ${solved ? 'is-solved' : ''}`}
          dir="ltr"
          style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, aspectRatio: `${cols} / ${rows}` }}
        >
          {puzzle.tiles.map((mask, i) => (
            <button
              key={i}
              className={`pz__cell lp__cell ${linked[i] ? 'is-linked' : ''}`}
              onClick={() => !disabled && onMove({ kind: 'rotate', cell: i })}
              aria-label={`אריח ${i + 1}`}
            >
              <svg className="lp__tile" viewBox="0 0 40 40" style={{ transform: `rotate(${state.turns[i]! * 90}deg)` }} aria-hidden="true">
                <Tile mask={mask} />
              </svg>
            </button>
          ))}
        </div>
      </div>
      <GameTools controls={controls} />
    </div>
  );
}

function Tile({ mask }: { mask: number }) {
  const arms: string[] = [];
  if (mask & N) arms.push('M20 20V0');
  if (mask & E) arms.push('M20 20H40');
  if (mask & S) arms.push('M20 20V40');
  if (mask & W) arms.push('M20 20H0');
  const degree = arms.length;
  return (
    <g className="lp__lines">
      <path d={arms.join('')} strokeWidth={7} strokeLinecap="round" fill="none" />
      {degree === 1 ? <circle cx={20} cy={20} r={8} className="lp__node" /> : <circle cx={20} cy={20} r={3.5} className="lp__joint" />}
    </g>
  );
}
