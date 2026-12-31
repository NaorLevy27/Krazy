import { lines, type MagicMove, type MagicPuzzle, type MagicState } from '@krazy/game-magic-square';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { keyOf } from '../shared/keys';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import './magic-square.css';

export function MagicSquareView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<MagicPuzzle, MagicState, MagicMove>) {
  const { n, target } = puzzle;
  const [sel, setSel] = useState<number | null>(() => puzzle.givens.findIndex((v) => v === null));
  const all = useMemo(() => lines(n), [n]);
  const sum = (line: number[]) => line.reduce((a, i) => a + (state.cells[i] ?? 0), 0);
  const full = (line: number[]) => line.every((i) => state.cells[i] !== null);
  const twice = new Set(state.cells.filter((v, i) => v !== null && state.cells.indexOf(v) !== i));
  const status = (line: number[]) => (full(line) ? (sum(line) === target ? 'is-ok' : 'is-bad') : '');
  const maxDigits = String(Math.max(...puzzle.solution)).length;

  // Digits build the number in the chosen cell; ⌫ takes the last one off.
  const key = (k: string) => {
    if (disabled || sel === null || puzzle.givens[sel] !== null) return;
    const now = state.cells[sel] ?? null;
    if (k === 'back') return onMove({ kind: 'place', cell: sel, value: now === null || now < 10 ? null : Math.floor(now / 10) });
    if (k === 'next') {
      const order = state.cells.map((_, i) => i).filter((i) => puzzle.givens[i] === null);
      const after = [...order.filter((i) => i > sel), ...order.filter((i) => i < sel)];
      const nextOpen = after.find((i) => state.cells[i] === null) ?? after[0];
      if (nextOpen !== undefined) setSel(nextOpen);
      return;
    }
    const typed = now !== null && String(now).length < maxDigits ? now * 10 + Number(k) : Number(k);
    onMove({ kind: 'place', cell: sel, value: typed });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keyOf(e);
      if (/^[0-9]$/.test(k) || k === 'back') key(k);
      else if (k === 'enter') key('next');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const rows = all.slice(0, n), cols = all.slice(n, 2 * n), [d1, d2] = [all[2 * n]!, all[2 * n + 1]!];

  return (
    <div className="pz ms">
      <p className="ms__target">
        כל שורה, טור ואלכסון <b>= {target}</b>
        {puzzle.range && (
          <span className="ms__range">
            המספרים {puzzle.range[0]} עד {puzzle.range[1]}, כל אחד פעם אחת
          </span>
        )}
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
                    className={`ms__cell ${given ? 'is-given' : ''} ${sel === cell ? 'is-sel' : ''} ${state.cells[cell] !== null && twice.has(state.cells[cell]!) ? 'is-twice' : ''}`}
                    aria-label={`שורה ${r + 1}, טור ${(cell % n) + 1}: ${state.cells[cell] ?? 'ריק'}${given ? ', נתון' : ''}`}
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
        <div className="ms__pad" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'next'].map((k) => (
            <button key={k} className={`ms__key ${k.length > 1 ? 'is-fn' : ''}`} onClick={() => key(k)} disabled={disabled} aria-label={k === 'back' ? 'מחיקה' : k === 'next' ? 'למשבצת הבאה' : k}>
              {k === 'back' ? '⌫' : k === 'next' ? 'הבאה ←' : k}
            </button>
          ))}
        </div>
      )}
      <GameTools controls={controls} />
    </div>
  );
}
