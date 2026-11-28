import { lines, type MagicMove, type MagicPuzzle, type MagicState } from '@krazy/game-magic-square';
import { useMemo, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import './magic-square.css';

export function MagicSquareView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<MagicPuzzle, MagicState, MagicMove>) {
  const { n, target } = puzzle;
  const [sel, setSel] = useState<number | null>(() => puzzle.givens.findIndex((v) => v === null));
  const all = useMemo(() => lines(n), [n]);
  const sum = (line: number[]) => line.reduce((a, i) => a + (state.cells[i] ?? 0), 0);
  const full = (line: number[]) => line.every((i) => state.cells[i] !== null);
  const status = (line: number[]) => (full(line) ? (sum(line) === target ? 'is-ok' : 'is-bad') : '');
  const placed = new Set(state.cells.filter((v, i) => v !== null && puzzle.givens[i] === null));
  const pool = puzzle.values.filter((v) => !puzzle.givens.includes(v));

  const place = (value: number | null) => {
    if (disabled || sel === null || puzzle.givens[sel] !== null) return;
    onMove({ kind: 'place', cell: sel, value });
    // Move on to the next empty cell, if there is one.
    const next = state.cells.findIndex((v, i) => i !== sel && v === null && puzzle.givens[i] === null);
    if (value !== null && next >= 0) setSel(next);
  };

  const rows = all.slice(0, n), cols = all.slice(n, 2 * n), [d1, d2] = [all[2 * n]!, all[2 * n + 1]!];

  return (
    <div className="pz ms">
      <p className="ms__target">
        כל שורה, טור ואלכסון <b>= {target}</b>
      </p>
      <div className="pz__stage">
        <div className={`ms__frame ${solved ? 'is-solved' : ''}`} style={{ '--n': n } as CSSProperties} dir="ltr">
          <span className={`ms__sum ms__sum--d ${status(d2)}`}>{sum(d2)}</span>
          {cols.map((_, c) => (
            <span key={`t${c}`} className="ms__gap" />
          ))}
          <span className={`ms__sum ms__sum--d ${status(d1)}`}>{sum(d1)}</span>
          {rows.map((row, r) => (
            <div key={r} className="ms__line">
              <span className="ms__gap" />
              {row.map((cell) => {
                const given = puzzle.givens[cell] !== null;
                return (
                  <button
                    key={cell}
                    className={`ms__cell ${given ? 'is-given' : ''} ${sel === cell ? 'is-sel' : ''}`}
                    onClick={() => !given && setSel(cell)}
                    disabled={disabled}
                  >
                    {state.cells[cell] ?? ''}
                  </button>
                );
              })}
              <span className={`ms__sum ${status(row)}`}>{sum(row)}</span>
            </div>
          ))}
          <span className="ms__gap" />
          {cols.map((col, c) => (
            <span key={c} className={`ms__sum ${status(col)}`}>
              {sum(col)}
            </span>
          ))}
          <span className="ms__gap" />
        </div>
      </div>
      {!solved && (
        <div className="ms__pool" dir="ltr">
          {pool.map((v) => (
            <button key={v} className={`ms__num ${placed.has(v) ? 'is-used' : ''}`} onClick={() => place(v)} disabled={disabled}>
              {v}
            </button>
          ))}
          <button className="ms__num is-clear" onClick={() => place(null)} disabled={disabled} aria-label="ניקוי">
            ⌫
          </button>
        </div>
      )}
      <GameTools controls={controls} />
    </div>
  );
}
