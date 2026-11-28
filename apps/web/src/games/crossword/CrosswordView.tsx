import { endsAllWords, type Arrow, type CrosswordMove, type CrosswordPuzzle, type CrosswordState, type Entry } from '@krazy/game-crossword';
import { displayLetter } from '@krazy/lexicon';
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools, ToolButton } from '../shared/GameTools';
import { useFit } from '../shared/useFit';
import './crossword.css';

const KEYS: string[][] = [
  ['ק', 'ר', 'א', 'ט', 'ו', 'פ', 'back'],
  ['ש', 'ד', 'ג', 'כ', 'ע', 'י', 'ח', 'ל'],
  ['ז', 'ס', 'ב', 'ה', 'נ', 'מ', 'צ', 'ת'],
];

const DIR_LABEL = { across: 'מאוזן', down: 'מאונך' } as const;

export function CrosswordView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<CrosswordPuzzle, CrosswordState, CrosswordMove>) {
  const { rows, cols, entries } = puzzle;
  // The grid takes exactly the room left between the clue bar and the keyboard.
  const fit = useFit<HTMLDivElement>(cols, rows, 54, 1);
  const [cursor, setCursor] = useState(() => ({
    cell: entries[0]!.cells[0]!,
    dir: entries[0]!.dir,
  }));

  const entryAt = useCallback((cell: number, dir: Entry['dir']) => entries.find((e) => e.dir === dir && e.cells.includes(cell)), [entries]);
  const active = entryAt(cursor.cell, cursor.dir) ?? entries.find((e) => e.cells.includes(cursor.cell))!;
  const clueAt = useMemo(() => new Map(puzzle.clueCells.map((c) => [c.cell, c.entries])), [puzzle.clueCells]);
  const wrong = useMemo(() => new Set(state.wrong), [state.wrong]);
  const revealed = useMemo(() => new Set(state.revealed), [state.revealed]);

  const tap = (cell: number) => {
    if (disabled || !puzzle.solution[cell]) return;
    if (cell === cursor.cell) {
      const other = cursor.dir === 'across' ? 'down' : 'across';
      if (entryAt(cell, other)) setCursor({ cell, dir: other });
      return;
    }
    setCursor({
      cell,
      dir: entryAt(cell, cursor.dir) ? cursor.dir : cursor.dir === 'across' ? 'down' : 'across',
    });
  };

  const goEntry = (step: number) => {
    const i = entries.indexOf(active);
    const next = entries[(i + step + entries.length) % entries.length]!;
    const empty = next.cells.find((c) => !state.letters[c]);
    setCursor({ cell: empty ?? next.cells[0]!, dir: next.dir });
  };

  const press = useCallback(
    (key: string) => {
      if (disabled) return;
      const k = active.cells.indexOf(cursor.cell);
      if (key === 'back') {
        if (state.letters[cursor.cell] && !revealed.has(cursor.cell)) onMove({ kind: 'clear', cell: cursor.cell });
        else if (k > 0) {
          const prev = active.cells[k - 1]!;
          onMove({ kind: 'clear', cell: prev });
          setCursor({ cell: prev, dir: active.dir });
        }
        return;
      }
      onMove({ kind: 'type', cell: cursor.cell, letter: key });
      // Move on to the next open cell of the word; at its end, stay put.
      const nextOpen = active.cells.slice(k + 1).find((c) => !state.letters[c]) ?? active.cells[k + 1];
      if (nextOpen !== undefined) setCursor({ cell: nextOpen, dir: active.dir });
    },
    [active, cursor.cell, disabled, onMove, revealed, state.letters],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') press('back');
      else if (/^[א-ת]$/.test(e.key)) press(e.key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press]);

  const inActive = new Set(active.cells);

  return (
    <div className="pz cw">
      <div className="cw__clue">
        <button className="cw__nav" onClick={() => goEntry(-1)} aria-label="ההגדרה הקודמת">
          ‹
        </button>
        <p className="cw__text">
          <span className="cw__num">{DIR_LABEL[active.dir]}</span>
          {active.short} <span className="cw__len">({active.cells.length})</span>
        </p>
        <button className="cw__nav" onClick={() => goEntry(1)} aria-label="ההגדרה הבאה">
          ›
        </button>
      </div>

      <div className="pz__stage cw__stage" ref={fit.ref}>
        <div
          className={`cw__grid ${solved ? 'is-solved' : ''}`}
          style={
            {
              gridTemplateColumns: `repeat(${cols}, var(--u))`,
              gridTemplateRows: `repeat(${rows}, var(--u))`,
              '--cols': cols,
              '--rows': rows,
              ...(fit.u ? { '--u': `${fit.u}px` } : {}),
            } as CSSProperties
          }
          dir="rtl"
        >
          {puzzle.solution.map((ch, cell) => {
            if (!ch) {
              const here = clueAt.get(cell);
              if (!here) return <div key={cell} className="cw__spare" />;
              return (
                <div key={cell} className={`cw__clues ${here.length > 1 ? 'is-two' : ''}`}>
                  {here.map((i, slot) => {
                    const e = entries[i]!;
                    return (
                      <button
                        key={i}
                        className={`cw__def ${e === active ? 'is-on' : ''}`}
                        onClick={() => !disabled && setCursor({ cell: e.cells.find((c) => !state.letters[c]) ?? e.cells[0]!, dir: e.dir })}
                      >
                        <span className={`cw__def-text ${e.short.length > (here.length > 1 ? 11 : 16) || Math.max(...e.short.split(' ').map((w) => w.length)) > 7 ? 'is-long' : ''}`}>{e.short}</span>
                        <ArrowMark arrow={e.arrow} slot={here.length > 1 ? slot : -1} />
                      </button>
                    );
                  })}
                </div>
              );
            }
            const letter = state.letters[cell];
            const cls = [
              'cw__cell',
              inActive.has(cell) ? 'is-word' : '',
              cell === cursor.cell ? 'is-cursor' : '',
              wrong.has(cell) ? 'is-wrong' : '',
              revealed.has(cell) ? 'is-revealed' : '',
            ].join(' ');
            return (
              <button key={cell} className={cls} onClick={() => tap(cell)} aria-label={`משבצת ${cell}`}>
                {letter ? displayLetter(letter, endsAllWords(puzzle, cell)) : ''}
              </button>
            );
          })}
        </div>
      </div>

      {!solved && (
        <div className="cw__keys" dir="rtl">
          {KEYS.map((row, r) => (
            <div key={r} className="cw__row">
              {row.map((k) => (
                <button key={k} className={`cw__key ${k === 'back' ? 'is-wide' : ''}`} onClick={() => press(k)} aria-label={k === 'back' ? 'מחיקה' : k}>
                  {k === 'back' ? '⌫' : k}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      <GameTools
        controls={{
          ...controls,
          hint: () => onMove({ kind: 'reveal', cell: cursor.cell }),
        }}
      >
        <ToolButton
          label={state.auto ? 'אוטו׳: פעיל' : 'בדיקה אוטו׳'}
          onClick={() => onMove({ kind: 'auto', on: !state.auto })}
          disabled={disabled}
          active={!!state.auto}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12.5l3.5 3.5L14 9.5" />
            <path d="M12.5 16l1.5 1.5L20 11.5" />
          </svg>
        </ToolButton>
        <ToolButton label="בדיקה" onClick={() => onMove({ kind: 'check' })} disabled={disabled || !!state.auto}>
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </ToolButton>
      </GameTools>
    </div>
  );
}

/** Straight and bent arrows from a clue square into its answer, as in a printed תשחץ. */
const ARROW_PATH: Record<Arrow, string> = {
  w: 'M11 6H2.5',
  s: 'M6 1V9.5',
  sw: 'M9 1V8H2.5',
  nw: 'M9 11V4H2.5',
  ws: 'M11 3H4V10.5',
  es: 'M1 3H8V10.5',
};
const ARROW_HEAD: Record<Arrow, string> = {
  w: 'M5 3.5L2 6l3 2.5',
  s: 'M3.5 7L6 10l2.5-3',
  sw: 'M5 5.5L2 8l3 2.5',
  nw: 'M5 1.5L2 4l3 2.5',
  ws: 'M1.5 8L4 11l2.5-3',
  es: 'M5.5 8L8 11l2.5-3',
};

function ArrowMark({ arrow, slot }: { arrow: Arrow; slot: number }) {
  return (
    <svg className={`cw__arrow at-${arrow} ${slot === 0 ? 'is-top' : slot === 1 ? 'is-bottom' : ''}`} viewBox="0 0 12 12" aria-hidden="true">
      <path d={ARROW_PATH[arrow]} />
      <path d={ARROW_HEAD[arrow]} />
    </svg>
  );
}
