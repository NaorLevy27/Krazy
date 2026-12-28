import { connectedTiles, maskAt, E, N, S, W, type LoopsMove, type LoopsPuzzle, type LoopsState } from '@krazy/game-loops';
import { useMemo } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import './loops.css';

export function LoopsView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<LoopsPuzzle, LoopsState, LoopsMove>) {
  const { rows, cols } = puzzle;
  const linked = useMemo(() => connectedTiles(puzzle, state), [puzzle, state]);

  return (
    <div className="pz">
      <p className="pz__rule">נגיעה מסובבת אריח. כל קו צריך להמשיך לאריח שלידו, ושום קו לא יוצא מהלוח</p>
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
              aria-label={`שורה ${Math.floor(i / cols) + 1}, טור ${(i % cols) + 1}: פתוח ${dirNames(maskAt(puzzle, state, i))}${linked[i] ? ', מחובר' : ''}`}
            >
              <span className="lp__bg" aria-hidden="true" />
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

const dirNames = (m: number) => [m & N && 'למעלה', m & E && 'ימינה', m & S && 'למטה', m & W && 'שמאלה'].filter(Boolean).join(' ו');

const MID: Record<number, string> = { [N]: '20 0', [E]: '40 20', [S]: '20 40', [W]: '0 20' };

/** One tile: caps get a ring, corners curve, straights and junctions run through the middle. */
function Tile({ mask }: { mask: number }) {
  const dirs = [N, E, S, W].filter((d) => mask & d);
  let d = '';
  if (dirs.length === 2 && (dirs[0]! | dirs[1]!) !== (N | S) && (dirs[0]! | dirs[1]!) !== (E | W)) {
    d = `M${MID[dirs[0]!]} Q20 20 ${MID[dirs[1]!]}`;
  } else {
    d = dirs.map((dir) => `M20 20L${MID[dir]}`).join('');
  }
  return (
    <g className="lp__lines">
      <path d={d} strokeWidth={8} strokeLinecap="round" fill="none" />
      {dirs.length === 1 && <circle cx={20} cy={20} r={8.5} className="lp__node" />}
      {dirs.length >= 3 && <circle cx={20} cy={20} r={5.5} className="lp__joint" />}
    </g>
  );
}
