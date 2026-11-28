import { conflicts, type Mark, type QueensMove, type QueensPuzzle, type QueensState } from '@krazy/game-queens';
import { useMemo, useRef, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import { usePointerCells } from '../shared/usePointerCells';
import './queens.css';

/** Soft region colours, distinct enough to read at a glance. */
const REGION = ['#F6DFE0', '#DCE8D6', '#F7E8C9', '#DCE9EC', '#E6DDF0', '#F8DCCB', '#D5E6E1', '#EFE3DD', '#EFD5DC'];

export function QueensView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<QueensPuzzle, QueensState, QueensMove>) {
  const n = puzzle.n;
  const bad = useMemo(() => conflicts(puzzle, state), [puzzle, state]);
  // A drag that starts on an empty cell paints crosses over empty cells, like the original.
  const painting = useRef(false);

  const pointer = usePointerCells({
    onStart(cell) {
      if (disabled) return;
      painting.current = state.marks[cell] === 0;
      onMove({ kind: 'cycle', cell });
    },
    onEnter(cell) {
      if (disabled || !painting.current) return;
      if (state.marks[cell] === 0) onMove({ kind: 'set', cell, mark: 1 });
    },
  });

  return (
    <div className="pz">
      <p className="pz__rule">נגיעה: איקס, נגיעה שנייה: מלכה. אפשר לגרור כדי לסמן הרבה איקסים</p>
      <div className="pz__stage">
        <div
          className={`pz__board qn ${solved ? 'is-solved' : ''}`}
          style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)` } as CSSProperties}
          dir="ltr"
          {...pointer}
        >
          {state.marks.map((mark, cell) => {
            const r = Math.floor(cell / n), c = cell % n;
            const reg = puzzle.regions[cell]!;
            const edgeR = c < n - 1 && puzzle.regions[cell + 1] !== reg;
            const edgeB = r < n - 1 && puzzle.regions[cell + n] !== reg;
            return (
              <div
                key={cell}
                data-cell={cell}
                className={`pz__cell qn__cell ${bad.has(cell) ? 'is-bad' : ''}`}
                style={{
                  background: REGION[reg % REGION.length],
                  borderRight: edgeR ? '2.5px solid var(--chocolate)' : '1px solid rgba(118,86,78,.14)',
                  borderBottom: edgeB ? '2.5px solid var(--chocolate)' : '1px solid rgba(118,86,78,.14)',
                }}
                role="gridcell"
                aria-label={`שורה ${r + 1} טור ${c + 1}${mark === 2 ? ' מלכה' : mark === 1 ? ' איקס' : ''}`}
              >
                <MarkIcon mark={mark} />
              </div>
            );
          })}
        </div>
      </div>
      <GameTools controls={controls} />
    </div>
  );
}

function MarkIcon({ mark }: { mark: Mark }) {
  if (mark === 1) {
    return (
      <svg className="qn__x" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 8l8 8M16 8l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (mark === 2) {
    return (
      <svg className="qn__crown" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 17l-1-9 5 4 4-7 4 7 5-4-1 9z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        <rect x="4" y="18.5" width="16" height="2.5" rx="1.2" fill="currentColor" />
      </svg>
    );
  }
  return null;
}
