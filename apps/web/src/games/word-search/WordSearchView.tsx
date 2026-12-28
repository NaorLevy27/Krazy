import { lineCells, type WordSearchMove, type WordSearchPuzzle, type WordSearchState } from '@krazy/game-word-search';
import { useMemo, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { GAME_COLORS, GameTools } from '../shared/GameTools';
import { usePointerCells } from '../shared/usePointerCells';
import './word-search.css';

export function WordSearchView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<WordSearchPuzzle, WordSearchState, WordSearchMove>) {
  const n = puzzle.size;
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);

  const pointer = usePointerCells({
    onStart(cell) {
      if (!disabled) setDrag({ from: cell, to: cell });
    },
    onEnter(cell) {
      // Only snaps to straight lines; an off-line cell keeps the last good one.
      setDrag((d) => (d && lineCells(n, d.from, cell) ? { ...d, to: cell } : d));
    },
    onEnd() {
      setDrag((d) => {
        if (d && d.from !== d.to) onMove({ kind: 'select', from: d.from, to: d.to });
        return null;
      });
    },
  });

  const selecting = useMemo(() => new Set(drag ? (lineCells(n, drag.from, drag.to) ?? []) : []), [drag, n]);
  const hintCells = useMemo(
    () => new Set(state.hinted.filter((i) => !state.found.includes(i)).map((i) => puzzle.words[i]!.start)),
    [state, puzzle],
  );

  // Column 0 sits on the right, so an x position counts from the right edge.
  const center = (cell: number) => ({ x: n - 1 - (cell % n) + 0.5, y: Math.floor(cell / n) + 0.5 });

  return (
    <div className="pz ws" style={{ '--chips': Math.ceil(puzzle.words.length / 4) } as CSSProperties}>
      <p className="ws__theme">
        <span className="ws__eyebrow">נושא</span> {puzzle.theme}
      </p>
      <div className="pz__stage">
        <div
          className={`pz__board ws__board ${solved ? 'is-solved' : ''}`}
          style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)`, '--n': n } as CSSProperties}
          dir="rtl"
          role="application"
          aria-label="לוח אותיות. חיצים מזיזים, רווח מתחיל ומסיים מילה"
          {...pointer}
        >
          <svg className="ws__marks" viewBox={`0 0 ${n} ${n}`} aria-hidden="true">
            {state.found.map((i) => {
              const w = puzzle.words[i]!;
              const a = center(w.start), b = center(w.end);
              return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={GAME_COLORS[i % GAME_COLORS.length]} className="ws__found" />;
            })}
            {drag && drag.from !== drag.to && (() => {
              const a = center(drag.from), b = center(drag.to);
              return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="ws__drag" />;
            })()}
          </svg>
          {puzzle.letters.map((ch, cell) => (
            <div
              key={cell}
              data-cell={cell}
              className={`pz__cell ws__cell ${selecting.has(cell) ? 'is-sel' : ''} ${hintCells.has(cell) ? 'is-hint' : ''}`}
            >
              {ch}
            </div>
          ))}
        </div>
      </div>
      <ul className="ws__words" aria-label="מילים">
        {puzzle.words.map((w, i) => {
          const found = state.found.includes(i);
          return (
            <li key={i} className={`ws__word ${found ? 'is-found' : ''}`} style={found ? ({ '--c': GAME_COLORS[i % GAME_COLORS.length] } as CSSProperties) : undefined}>
              {w.word}
            </li>
          );
        })}
      </ul>
      <GameTools controls={controls} />
    </div>
  );
}
