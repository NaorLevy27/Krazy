import { sizeOf, solutionAt, type WordSquareMove, type WordSquarePuzzle, type WordSquareState } from '@krazy/game-word-square';
import { keyRows, keyValue } from '../shared/hebrewKeys';
import { NativeKeys, useDeviceKeyboard } from '../shared/NativeKeys';
import { displayLetter } from '@krazy/lexicon';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { isHebrew, keyOf } from '../shared/keys';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import { useFit } from '../shared/useFit';
import '../crossword/crossword.css';
import './word-square.css';

/** The standard Israeli layout, final letters included. */
const KEYS = keyRows();

export function WordSquareView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<WordSquarePuzzle, WordSquareState, WordSquareMove>) {
  const device = useDeviceKeyboard();
  const n = sizeOf(puzzle);
  const fit = useFit<HTMLDivElement>(n, n, 76, 6);
  const lineNos = Array.from({ length: n }, (_, k) => k);
  const open = (i: number) => !puzzle.givens.includes(i) && !state.revealed.includes(i);
  const [sel, setSel] = useState(() => Math.max(0, state.letters.findIndex((ch, i) => open(i) && !ch)));
  const [dir, setDir] = useState<'row' | 'col'>('row');
  const r = Math.floor(sel / n), c = sel % n;
  const line = dir === 'row' ? lineNos.map((k) => r * n + k) : lineNos.map((k) => k * n + c);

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
      if (next !== undefined) return setSel(next);
      // End of the word: on to the next line that still has a gap.
      for (let step = 1; step < n; step++) {
        const at = ((dir === 'row' ? r : c) + step) % n;
        const cells = lineNos.map((m) => (dir === 'row' ? at * n + m : m * n + at));
        const gap = cells.find((i) => i !== sel && open(i) && !state.letters[i]);
        if (gap !== undefined) return setSel(gap);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disabled, sel, line.join(), state.letters, onMove],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keyOf(e), go = { ArrowUp: -n, ArrowDown: n, ArrowLeft: 1, ArrowRight: -1 }[k];
      if (go !== undefined) {
        const to = sel + go, along = Math.abs(go) === 1;
        if (to < 0 || to >= n * n || (along && Math.floor(to / n) !== Math.floor(sel / n))) return;
        return setSel(to);
      }
      if (k === 'back' || isHebrew(k)) press(k);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press, sel, n]);

  const clueFor = (kind: 'row' | 'col', k: number) => (kind === 'row' ? puzzle.rowClues[k] : puzzle.colClues[k]);
  const missed = !solved && state.letters.every(Boolean) && state.letters.some((ch, i) => ch !== solutionAt(puzzle, i));
  const activeK = dir === 'row' ? r : c;

  return (
    <div className="pz wq">
      <div className="cw__clue wq__clue">
        <span />
        <p className="cw__text">
          <span className="cw__num">{puzzle.symmetric ? `שורה וטור ${activeK + 1}` : dir === 'row' ? `שורה ${activeK + 1}` : `טור ${activeK + 1}`}</span>
          {clueFor(dir, activeK)}
          {missed && <span className="wq__missed" role="status">הכול מלא, אבל יש אות שלא מתאימה</span>}
        </p>
        <span />
      </div>
      <div className="pz__stage wq__stage" ref={fit.ref}>
        <div className={`wq__grid ${solved ? 'is-solved' : ''}`} dir="rtl" style={{ '--n': n, '--u': `${fit.u}px` } as CSSProperties}>
          {state.letters.map((ch, i) => (
            <button
              key={i}
              className={`wq__cell ${!open(i) ? 'is-given' : ''} ${line.includes(i) ? 'is-line' : ''} ${i === sel ? 'is-sel' : ''}`}
              onClick={() => tap(i)}
              aria-label={`שורה ${Math.floor(i / n) + 1}, טור ${(i % n) + 1}: ${ch || 'ריק'}${puzzle.givens.includes(i) ? ', נתון' : ''}`}
              disabled={disabled}
            >
              {ch ? displayLetter(ch, i % n === n - 1 && Math.floor(i / n) === n - 1) : ''}
            </button>
          ))}
        </div>
      </div>
      <ol className={`wq__list ${puzzle.symmetric ? '' : 'is-both'}`} style={{ '--n': n } as CSSProperties}>
        {(puzzle.symmetric ? (['row'] as const) : (['row', 'col'] as const)).flatMap((kind) =>
          lineNos.map((k) => (
            <li key={`${kind}${k}`} className={dir === kind && activeK === k ? 'is-on' : ''}>
              <button type="button" onClick={() => (setDir(kind), setSel(kind === 'row' ? k * n : k))}>
                <b>{puzzle.symmetric ? k + 1 : `${kind === 'row' ? 'שורה' : 'טור'} ${k + 1}`}</b> {clueFor(kind, k)}
              </button>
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
      <GameTools undo={false} controls={controls} />
    </div>
  );
}
