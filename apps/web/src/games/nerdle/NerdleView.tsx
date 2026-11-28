import { LENGTH, type NerdleMove, type NerdlePuzzle, type NerdleState } from '@krazy/game-nerdle';
import { keyMarks } from '@krazy/game-sdk';
import { IconBulb } from '@krazy/ui';
import { useEffect, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import '../wordle/wordle.css';
import './nerdle.css';

const ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['enter', '+', '-', '*', '/', '=', 'back'],
];
const SHOW: Record<string, string> = { '*': '×', '/': '÷', '-': '−' };
const show = (ch: string) => SHOW[ch] ?? ch;

export function NerdleView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<NerdlePuzzle, NerdleState, NerdleMove>) {
  const [toast, setToast] = useState<string | null>(null);
  const lost = !solved && state.guesses.length >= puzzle.maxGuesses;
  const keys = keyMarks(state.guesses, state.marks);
  const active = state.guesses.length;

  useEffect(() => {
    if (!state.error) return;
    setToast(state.error === 'short' ? 'חסרים תווים' : 'זו לא משוואה נכונה');
    const t = window.setTimeout(() => setToast(null), 1500);
    return () => window.clearTimeout(t);
  }, [state.errorSeq, state.error]);

  const press = (k: string) => {
    if (disabled) return;
    if (k === 'back') onMove({ kind: 'back' });
    else if (k === 'enter') onMove({ kind: 'submit' });
    else onMove({ kind: 'type', symbol: k });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') press('back');
      else if (e.key === 'Enter') press('enter');
      else if ('0123456789+-*/='.includes(e.key) && e.key.length === 1) press(e.key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="wdl nrd">
      <div className="wdl-stage">
        {toast && <div className="wdl-toast" role="status">{toast}</div>}
        <div className="wdl-board" dir="ltr">
          {Array.from({ length: puzzle.maxGuesses }, (_, row) => {
            const guess = state.guesses[row];
            const isActive = row === active && !solved && !lost;
            const text = guess ?? (isActive ? state.current : '');
            return (
              <div key={isActive ? `a-${state.errorSeq}` : row} className={`wdl-row ${isActive && state.error ? 'is-shake' : ''}`} style={{ direction: 'ltr' }}>
                {Array.from({ length: LENGTH }, (_, i) => {
                  const mark = state.marks[row]?.[i];
                  const hinted = isActive && !text[i] && state.revealed.includes(i);
                  const ch = text[i] ?? (hinted ? puzzle.answer[i] : '');
                  return (
                    <div
                      key={i}
                      className={`wdl-tile ${text[i] && !mark ? 'is-filled' : ''} ${mark ? `is-${mark} is-reveal` : ''} ${hinted ? 'is-hinted' : ''}`}
                      style={{ '--i': i } as CSSProperties}
                    >
                      <span>{ch ? show(ch) : ''}</span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="wdl-bar">
        <span className="wdl-count">
          ניסיון {Math.min(active + 1, puzzle.maxGuesses)} מתוך {puzzle.maxGuesses}
        </span>
        <button className="wdl-hint" onClick={controls.hint} disabled={!controls.canHint}>
          <IconBulb size={18} />
          רמז
        </button>
      </div>

      <div className="wdl-keys" dir="ltr">
        {ROWS.map((row, r) => (
          <div className="wdl-keyrow" key={r}>
            {row.map((k) => {
              const mark = keys.get(k);
              return (
                <button
                  key={k}
                  className={`wdl-key ${k === 'back' || k === 'enter' ? 'is-wide' : ''} ${k === 'enter' ? 'nrd-enter' : ''} ${mark ? `is-${mark}` : ''}`}
                  onClick={() => press(k)}
                  disabled={disabled}
                  aria-label={k === 'back' ? 'מחיקה' : k === 'enter' ? 'אישור' : k}
                >
                  {k === 'back' ? '⌫' : k === 'enter' ? 'אישור' : show(k)}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
