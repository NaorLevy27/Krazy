import { endsAllWords, lockedCells, type Arrow, type CrosswordMove, type CrosswordPuzzle, type CrosswordState, type Entry } from '@krazy/game-crossword';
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
  const locked = useMemo(() => lockedCells(puzzle, state), [puzzle, state]);
  const confirmed = useMemo(() => new Set(state.confirmed ?? []), [state.confirmed]);
  /** The square locked for guessing, if any. */
  const [pin, setPin] = useState<number | null>(null);
  useEffect(() => {
    if (pin !== null && locked.has(pin)) setPin(null);
  }, [locked, pin]);
  const done = useMemo(() => new Set(state.done ?? []), [state.done]);
  const doneCells = useMemo(() => new Set([...done].flatMap((i) => entries[i]!.cells)), [done, entries]);
  /** Where to start writing in a word: its first empty cell, else its first one you can change. */
  const startOf = useCallback((e: Entry) => e.cells.find((c) => !state.letters[c] && !locked.has(c)) ?? e.cells.find((c) => !locked.has(c)) ?? e.cells[0]!, [locked, state.letters]);

  const tap = (cell: number) => {
    if (disabled || !puzzle.solution[cell]) return;
    if (pin !== null && cell !== pin) setPin(null);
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

  /** The next word in that direction that isn't finished yet (any word once all are). */
  const entryAfter = useCallback(
    (from: Entry, step: number, skip = done) => {
      const i = entries.indexOf(from);
      for (let k = 1; k <= entries.length; k++) {
        const e = entries[(i + step * k + entries.length * k) % entries.length]!;
        if (!skip.has(entries.indexOf(e))) return e;
      }
      return entries[(i + step + entries.length) % entries.length]!;
    },
    [done, entries],
  );

  const goEntry = (step: number) => {
    setPin(null);
    const next = entryAfter(active, step);
    setCursor({ cell: startOf(next), dir: next.dir });
  };

  const press = useCallback(
    (key: string) => {
      if (disabled) return;
      if (pin !== null) {
        // A locked square: every letter is a guess, checked at once; the cursor stays put.
        if (key === 'back') {
          if (state.letters[pin] && !locked.has(pin)) onMove({ kind: 'clear', cell: pin });
          return;
        }
        onMove({ kind: 'guess', cell: pin, letter: key });
        if (normalizeKey(key) === puzzle.solution[pin]) setPin(null);
        return;
      }
      const cells = active.cells;
      const k = cells.indexOf(cursor.cell);
      if (key === 'back') {
        if (state.letters[cursor.cell] && !locked.has(cursor.cell)) {
          onMove({ kind: 'clear', cell: cursor.cell });
          return;
        }
        // Step back over locked letters to the previous one you can erase.
        const prev = cells
          .slice(0, Math.max(0, k))
          .reverse()
          .find((c) => !locked.has(c));
        if (prev !== undefined) {
          onMove({ kind: 'clear', cell: prev });
          setCursor({ cell: prev, dir: active.dir });
        }
        return;
      }
      // Locked letters are skipped: write into the next cell of the word you can change.
      const target = locked.has(cursor.cell) ? cells.slice(k + 1).find((c) => !locked.has(c)) : cursor.cell;
      if (target === undefined) return;
      onMove({ kind: 'type', cell: target, letter: key });
      const t = cells.indexOf(target);
      const after = state.letters.slice();
      after[target] = normalizeKey(key);
      // A word that comes out right moves the cursor on (see the effect below).
      if (cells.every((c) => after[c] === puzzle.solution[c])) return;
      // Otherwise on to the next open cell of the word; at its end, stay put.
      const rest = cells.slice(t + 1).filter((c) => !locked.has(c));
      const nextOpen = rest.find((c) => !after[c]) ?? rest[0];
      if (nextOpen !== undefined) setCursor({ cell: nextOpen, dir: active.dir });
    },
    [active, cursor.cell, disabled, locked, onMove, pin, puzzle.solution, state.letters],
  );

  // Once the word you're on is finished (typed or by a hint), go on to the next unfinished one.
  const activeIndex = entries.indexOf(active);
  useEffect(() => {
    if (!done.has(activeIndex) || done.size === entries.length) return;
    const next = entryAfter(entries[activeIndex]!, 1);
    setCursor({ cell: startOf(next), dir: next.dir });
    // Only when the set of finished words changes, not when you tap a finished word.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.done]);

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
          <span className="cw__pattern" dir="rtl" aria-label="האותיות שכבר במילה">
            {active.cells.map((c, k) => (
              <span key={c} className={`cw__slot ${state.letters[c] ? 'is-filled' : ''} ${c === (pin ?? cursor.cell) ? 'is-here' : ''} ${wrong.has(c) ? 'is-wrong' : ''}`}>
                {state.letters[c] ? displayLetter(state.letters[c]!, k === active.cells.length - 1) : '_'}
              </span>
            ))}
          </span>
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
                      <button key={i} className={`cw__def ${e === active ? 'is-on' : ''} ${done.has(i) ? 'is-done' : ''}`} onClick={() => {
                          if (disabled) return;
                          setPin(null);
                          setCursor({ cell: startOf(e), dir: e.dir });
                        }}>
                        <span className={`cw__def-text ${e.short.length > (here.length > 1 ? 11 : 16) || Math.max(...e.short.split(' ').map((w) => w.length)) > 7 ? 'is-long' : ''}`}>{e.short}</span>
                        <ArrowMark arrow={e.arrow} slot={here.length > 1 ? slot : -1} />
                        {done.has(i) && (
                          <span className={`cw__tick ${here.length > 1 ? (slot === 0 ? 'is-top' : 'is-bottom') : ''}`} aria-label="נפתרה">
                            ✓
                          </span>
                        )}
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
              doneCells.has(cell) ? 'is-done' : '',
              confirmed.has(cell) ? 'is-confirmed' : '',
              cell === pin ? 'is-pinned' : '',
            ].join(' ');
            return (
              <button key={cell} className={cls} onClick={() => tap(cell)} aria-label={`משבצת ${cell}`}>
                {letter ? displayLetter(letter, endsAllWords(puzzle, cell)) : ''}
                {cell === pin && <LockMark />}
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
          hint: () => onMove({ kind: 'reveal', cell: pin ?? cursor.cell }),
        }}
      >
        <ToolButton
          label={pin !== null ? 'נעולה' : 'מנעול'}
          onClick={() => setPin(pin !== null ? null : cursor.cell)}
          disabled={disabled || (pin === null && locked.has(cursor.cell))}
          active={pin !== null}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
            <path d={pin !== null ? 'M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3' : 'M8.5 10.5V7.5a3.5 3.5 0 0 1 6.8-1.2'} />
          </svg>
        </ToolButton>
      </GameTools>
    </div>
  );
}

/** Keyboard letters as the game stores them: final forms count as regular ones. */
const FINAL: Record<string, string> = {
  ך: 'כ',
  ם: 'מ',
  ן: 'נ',
  ף: 'פ',
  ץ: 'צ',
};
const normalizeKey = (k: string) => FINAL[k] ?? k;

/** A small padlock on the square locked for guessing. */
function LockMark() {
  return (
    <svg className="cw__lock" viewBox="0 0 12 12" aria-label="נעולה">
      <rect x="2.5" y="5.5" width="7" height="5" rx="1.2" />
      <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" />
    </svg>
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
