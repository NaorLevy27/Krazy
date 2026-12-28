import type { ZipMove, ZipPuzzle, ZipState } from '@krazy/game-zip';
import { useMemo } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools, ToolButton } from '../shared/GameTools';
import { usePointerCells } from '../shared/usePointerCells';
import './zip.css';

export function ZipView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<ZipPuzzle, ZipState, ZipMove>) {
  const { rows, cols } = puzzle;
  const visited = useMemo(() => new Set(state.path), [state.path]);
  const center = (i: number) => ({ x: (i % cols) + 0.5, y: Math.floor(i / cols) + 0.5 });

  /** Fast swipes can jump cells: walk the straight line between them so none are skipped. */
  const goTo = (cell: number) => {
    const end = state.path[state.path.length - 1];
    if (end === undefined) {
      onMove({ kind: 'to', cell });
      return;
    }
    const er = Math.floor(end / cols), ec = end % cols, r = Math.floor(cell / cols), c = cell % cols;
    if (er === r || ec === c) {
      const steps = Math.abs(er - r) + Math.abs(ec - c);
      for (let k = 1; k <= steps; k++) {
        const rr = er + Math.sign(r - er) * (er === r ? 0 : k);
        const cc = ec + Math.sign(c - ec) * (ec === c ? 0 : k);
        onMove({ kind: 'to', cell: rr * cols + cc });
      }
    } else onMove({ kind: 'to', cell });
  };

  const pointer = usePointerCells({
    onStart: (cell) => !disabled && goTo(cell),
    onEnter: (cell) => !disabled && goTo(cell),
  });

  const line = state.path.map((i) => center(i));
  const reached = state.path.filter((c) => puzzle.checkpoints.includes(c)).length;

  return (
    <div className="pz">
      <p className="pz__rule">קו אחד מ-1 עד {puzzle.checkpoints.length}, דרך כל המשבצות</p>
      <div className="pz__stage">
        <div className={`pz__board zp ${solved ? 'is-solved' : ''}`} dir="ltr" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }} role="grid" aria-label="לוח. חיצים מזיזים, רווח מתחיל ומסיים קו" {...pointer}>
          {Array.from({ length: rows * cols }, (_, i) => (
            <div key={i} data-cell={i} className={`pz__cell zp__cell ${visited.has(i) ? 'is-on' : ''}`} role="gridcell" aria-label={`שורה ${Math.floor(i / cols) + 1}, טור ${(i % cols) + 1}${puzzle.checkpoints.includes(i) ? `, המספר ${puzzle.checkpoints.indexOf(i) + 1}` : ''}${visited.has(i) ? ', בדרך' : ''}`} />
          ))}
          <svg className="zp__svg" viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" aria-hidden="true">
            {line.length > 1 && (
              <polyline
                points={line.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke={solved ? 'var(--chocolate)' : 'var(--dusty-rose)'}
                strokeWidth={0.42}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
          {puzzle.checkpoints.map((cell, k) => {
            const p = center(cell);
            return (
              <span
                key={cell}
                className={`zp__dot ${k < reached ? 'is-done' : ''} ${k === reached ? 'is-next' : ''}`}
                style={{ left: `${(p.x / cols) * 100}%`, top: `${(p.y / rows) * 100}%` }}
              >
                {k + 1}
              </span>
            );
          })}
        </div>
      </div>
      <GameTools controls={controls}>
        <ToolButton label="מההתחלה" onClick={() => onMove({ kind: 'reset' })} disabled={disabled || state.path.length === 0}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
          </svg>
        </ToolButton>
      </GameTools>
    </div>
  );
}
