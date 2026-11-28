import { lineDone, type Cell, type NonoMove, type NonoPuzzle, type NonoState } from '@krazy/game-nonogram';
import { useRef, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import { usePointerCells } from '../shared/usePointerCells';
import './nonogram.css';

type Mode = 'fill' | 'cross';

export function NonogramView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<NonoPuzzle, NonoState, NonoMove>) {
  const { rows, cols } = puzzle;
  const [mode, setMode] = useState<Mode>('fill');
  // A drag applies one value: whatever the first cell turned into, so it paints or erases a line.
  const paint = useRef<Cell>(1);

  const target = (cell: number): Cell | null => {
    const now = state.cells[cell]!;
    if (mode === 'fill') return now === 1 ? 0 : now === 0 ? 1 : null;
    return now === 2 ? 0 : now === 0 ? 2 : null;
  };

  const pointer = usePointerCells({
    onStart(cell) {
      if (disabled) return;
      const next = target(cell);
      if (next === null) return;
      paint.current = next;
      onMove({ kind: 'set', cell, value: next });
    },
    onEnter(cell) {
      if (disabled) return;
      const now = state.cells[cell]!;
      // Paint over blanks only, erase only what matches, never flip a fill into a cross mid-drag.
      if (paint.current === 0 ? now === (mode === 'fill' ? 1 : 2) : now === 0) onMove({ kind: 'set', cell, value: paint.current });
    },
  });

  const kr = Math.max(...puzzle.rowClues.map((c) => c.length));
  const kc = Math.max(...puzzle.colClues.map((c) => c.length));

  return (
    <div className="pz">
      <div className="pz__stage">
        <div
          className={`nono ${solved ? 'is-solved' : ''}`}
          style={{ '--n': cols, '--m': rows, '--kr': kr, '--kc': kc } as CSSProperties}
          dir="ltr"
        >
          <div className="nono__corner" />
          <div className="nono__cols">
            {puzzle.colClues.map((clue, c) => (
              <div key={c} className={`nono__clue nono__clue--col ${lineDone(puzzle, state, 'col', c) ? 'is-done' : ''}`}>
                {clue.map((v, i) => (
                  <span key={i}>{v}</span>
                ))}
              </div>
            ))}
          </div>
          <div className="nono__rows">
            {puzzle.rowClues.map((clue, r) => (
              <div key={r} className={`nono__clue nono__clue--row ${lineDone(puzzle, state, 'row', r) ? 'is-done' : ''}`}>
                {clue.map((v, i) => (
                  <span key={i}>{v}</span>
                ))}
              </div>
            ))}
          </div>
          <div
            className="nono__board"
            style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}
            {...pointer}
          >
            {state.cells.map((v, cell) => {
              const r = Math.floor(cell / cols), c = cell % cols;
              const cls = [
                'nono__cell',
                v === 1 ? 'is-on' : '',
                v === 2 ? 'is-x' : '',
                c % 5 === 4 && c < cols - 1 ? 'edge-r' : '',
                r % 5 === 4 && r < rows - 1 ? 'edge-b' : '',
              ].join(' ');
              return (
                <div key={cell} data-cell={cell} className={cls} role="gridcell" aria-label={`שורה ${r + 1} טור ${c + 1}`}>
                  {v === 2 && (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M7 7l10 10M17 7L7 17" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {solved ? (
        <p className="nono__title">ציירת: {puzzle.title}</p>
      ) : (
        <div className="nono__modes" role="radiogroup" aria-label="מה לסמן">
          <button role="radio" aria-checked={mode === 'fill'} className={`nono__mode ${mode === 'fill' ? 'is-on' : ''}`} onClick={() => setMode('fill')}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" />
            </svg>
            צביעה
          </button>
          <button role="radio" aria-checked={mode === 'cross'} className={`nono__mode ${mode === 'cross' ? 'is-on' : ''}`} onClick={() => setMode('cross')}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M7 7l10 10M17 7L7 17" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            איקס
          </button>
        </div>
      )}
      <GameTools controls={controls} />
    </div>
  );
}
