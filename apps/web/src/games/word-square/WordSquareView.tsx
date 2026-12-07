import { type WordSquareMove, type WordSquarePuzzle, type WordSquareState } from '@krazy/game-word-square';
import { keyRows, keyValue } from '../shared/hebrewKeys';
import { NativeKeys, useDeviceKeyboard } from '../shared/NativeKeys';
import { displayLetter } from '@krazy/lexicon';
import { useCallback, useEffect, useState } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import '../crossword/crossword.css';
import './word-square.css';

/** The standard Israeli layout, final letters included. */
const KEYS = keyRows();

export function WordSquareView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<WordSquarePuzzle, WordSquareState, WordSquareMove>) {
  const device = useDeviceKeyboard();
  const open = (i: number) => !puzzle.givens.includes(i) && !state.revealed.includes(i);
  const [sel, setSel] = useState(() => [...Array(9).keys()].find(open) ?? 0);
  const [dir, setDir] = useState<'row' | 'col'>('row');
  const r = Math.floor(sel / 3), c = sel % 3;
  const line = dir === 'row' ? [0, 1, 2].map((k) => r * 3 + k) : [0, 1, 2].map((k) => k * 3 + c);

  const tap = (i: number) => {
    if (i === sel) setDir((d) => (d === 'row' ? 'col' : 'row'));
    else setSel(i);
  };

  const press = useCallback(
    (key: string) => {
      if (disabled) return;
      if (key === 'back') {
        if (state.letters[sel] && open(sel)) return onMove({ kind: 'clear', cell: sel });
        const k = line.indexOf(sel);
        if (k > 0) setSel(line[k - 1]!);
        return;
      }
      if (open(sel)) onMove({ kind: 'type', cell: sel, letter: key });
      const k = line.indexOf(sel);
      const next = line.slice(k + 1).find((i) => open(i) && !state.letters[i]) ?? line.slice(k + 1).find(open);
      if (next !== undefined) setSel(next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disabled, sel, line.join(), state.letters, onMove],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') press('back');
      else if (/^[א-ת]$/.test(e.key)) press(e.key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press]);

  const clueFor = (kind: 'row' | 'col', k: number) => (kind === 'row' ? puzzle.rowClues[k] : puzzle.colClues[k]);
  const activeK = dir === 'row' ? r : c;

  return (
    <div className="pz wq">
      <div className="cw__clue wq__clue">
        <span />
        <p className="cw__text">
          <span className="cw__num">{puzzle.symmetric ? `שורה וטור ${activeK + 1}` : dir === 'row' ? `שורה ${activeK + 1}` : `טור ${activeK + 1}`}</span>
          {clueFor(dir, activeK)}
        </p>
        <span />
      </div>
      <div className="pz__stage">
        <div className={`wq__grid ${solved ? 'is-solved' : ''}`} dir="rtl">
          {state.letters.map((ch, i) => (
            <button
              key={i}
              className={`wq__cell ${!open(i) ? 'is-given' : ''} ${line.includes(i) ? 'is-line' : ''} ${i === sel ? 'is-sel' : ''}`}
              onClick={() => tap(i)}
              disabled={disabled}
            >
              {ch ? displayLetter(ch, i % 3 === 2 && (puzzle.symmetric || Math.floor(i / 3) === 2)) : ''}
            </button>
          ))}
        </div>
      </div>
      <ol className="wq__list">
        {(puzzle.symmetric ? (['row'] as const) : (['row', 'col'] as const)).flatMap((kind) =>
          [0, 1, 2].map((k) => (
            <li key={`${kind}${k}`} className={dir === kind && activeK === k ? 'is-on' : ''} onClick={() => (setDir(kind), setSel(kind === 'row' ? k * 3 : k))}>
              <b>{puzzle.symmetric ? k + 1 : `${kind === 'row' ? 'שורה' : 'טור'} ${k + 1}`}</b> {clueFor(kind, k)}
            </li>
          )),
        )}
      </ol>
      {!solved && device && <NativeKeys />}
      {!solved && !device && (
        <div className="cw__keys" dir="ltr">
          {KEYS.map((row, ri) => (
            <div key={ri} className="cw__row">
              {row.map((k) => (
                <button key={k} className={`cw__key ${k === 'back' ? 'is-wide' : ''}`} onClick={() => press(keyValue(k))} aria-label={k === 'back' ? 'מחיקה' : k}>
                  {k === 'back' ? '⌫' : k}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      <GameTools controls={controls} />
    </div>
  );
}
