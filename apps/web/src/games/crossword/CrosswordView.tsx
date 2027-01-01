import { alsoFits, lockedCells, wordNudge, type CrosswordMove, type CrosswordPuzzle, type CrosswordState, type Entry } from '@krazy/game-crossword';
import { keyRows, keyValue } from '../shared/hebrewKeys';
import { NativeKeys, useDeviceKeyboard } from '../shared/NativeKeys';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { isHebrew, keyOf } from '../shared/keys';
import type { GameViewProps } from '../../app/views';
import { GameTools, ToolButton } from '../shared/GameTools';
import { useFit } from '../shared/useFit';
import { updateSettings, useSettings } from '../../app/settings';
import { ClueReport, useHold } from './ClueFlag';
import { useOnline } from '../../online/account';
import { useClueLog } from './useClueLog';
import './crossword.css';

/** The standard Israeli layout, with the regular letters only. */
const KEYS = keyRows(false, false);

const DIR_LABEL = { across: 'מאוזן', down: 'מאונך' } as const;

export function CrosswordView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<CrosswordPuzzle, CrosswordState, CrosswordMove>) {
  const device = useDeviceKeyboard();
  const { rows, cols, entries } = puzzle;
  // The grid takes exactly the room left between the clue bar and the keyboard.
  const fit = useFit<HTMLDivElement>(cols, rows, 96, 1);
  // Start (or come back) on the unfinished word with the most letters in it.
  /** Squares too small for words (a small phone, or the keyboard is up): numbers in the grid, the definitions in the bar above. */
  const tiny = fit.u > 0 && fit.u < 30;
  const [cursor, setCursor] = useState(() => {
    const finished = new Set(state.done ?? []);
    const have = (e: Entry) => e.cells.filter((c) => state.letters[c]).length;
    const e = entries.filter((_, i) => !finished.has(i)).sort((a, b) => have(b) - have(a))[0] ?? entries[0]!;
    return { cell: e.cells.find((c) => !state.letters[c]) ?? e.cells[0]!, dir: e.dir };
  });

  const entryAt = useCallback((cell: number, dir: Entry['dir']) => entries.find((e) => e.dir === dir && e.cells.includes(cell)), [entries]);
  const active = entryAt(cursor.cell, cursor.dir) ?? entries.find((e) => e.cells.includes(cursor.cell))!;
  const clueAt = useMemo(() => new Map(puzzle.clueCells.map((c) => [c.cell, c.entries])), [puzzle.clueCells]);
  const wrong = useMemo(() => new Set(state.wrong), [state.wrong]);
  const revealed = useMemo(() => new Set(state.revealed), [state.revealed]);
  const locked = useMemo(() => lockedCells(puzzle, state), [puzzle, state]);
  const confirmed = useMemo(() => new Set(state.confirmed ?? []), [state.confirmed]);
  /** Every letter is checked as it is written, rather than every word once it is full. */
  const byLetter = useSettings().check === 'letter';
  const done = useMemo(() => new Set(state.done ?? []), [state.done]);
  const doneCells = useMemo(() => new Set([...done].flatMap((i) => entries[i]!.cells)), [done, entries]);
  // An answer of two words ("דון קישוט"): the first letter of each later word, by direction, so
  // the grid can draw a clear line where one word ends and the next begins.
  const splits = useMemo(() => {
    const out = { across: new Set<number>(), down: new Set<number>() };
    for (const e of entries) {
      let k = 0;
      for (const n of (e.parts ?? []).slice(0, -1)) (k += n), out[e.dir].add(e.cells[k]!);
    }
    return out;
  }, [entries]);
  /** Indices in a word after which the next word starts. */
  const breaksOf = (e: Entry) => new Set((e.parts ?? []).slice(0, -1).map((_, i, a) => a.slice(0, i + 1).reduce((s, n) => s + n, 0) - 1));
  /** Where to start writing in a word: its first empty cell, else its first one you can change. */
  const startOf = useCallback((e: Entry) => e.cells.find((c) => !state.letters[c] && !locked.has(c)) ?? e.cells.find((c) => !locked.has(c)) ?? e.cells[0]!, [locked, state.letters]);

  const { session } = useOnline();
  /** The clue the player says is off: a long press on it, or the line under a finished grid. */
  const [reported, setReported] = useState<Entry | null>(null);
  const hold = useHold(() => setReported(active));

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
    const next = entryAfter(active, step);
    setCursor({ cell: startOf(next), dir: next.dir });
  };

  /** When the last word closed itself. */
  const closedAt = useRef(0);
  /** How many of the known opening letters were just written again, before this square. */
  const retyped = useRef({ cell: -1, n: 0 });
  const press = useCallback(
    (key: string) => {
      if (disabled) return;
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
      // Letters typed right after a word closed itself belong to that word, not to the next one.
      if (Date.now() - closedAt.current < 350) return;
      // The cursor opens past the letters already known. Someone writing the whole word from its
      // first letter gets those letters taken as read, one by one.
      const known = cells.slice(0, k);
      if (k > 0 && !state.letters[cursor.cell] && known.every((c) => locked.has(c)) && normalizeKey(key) !== puzzle.solution[cursor.cell]) {
        const said = retyped.current.cell === cursor.cell ? retyped.current.n : 0;
        if (said < k && normalizeKey(key) === puzzle.solution[known[said]!]) {
          retyped.current = { cell: cursor.cell, n: said + 1 };
          return;
        }
      }
      if (locked.has(cursor.cell) && normalizeKey(key) === puzzle.solution[cursor.cell] && k + 1 < cells.length) {
        // Typing the whole word: a letter that is already there just moves on.
        setCursor({ cell: cells[k + 1]!, dir: active.dir });
        return;
      }
      const target = locked.has(cursor.cell) ? (cells.slice(k + 1).find((c) => !locked.has(c)) ?? cells.find((c) => !locked.has(c) && !state.letters[c])) : cursor.cell;
      if (target === undefined) return;
      onMove({ kind: byLetter ? 'guess' : 'type', cell: target, letter: key });
      // A wrong letter waits where it is, marked, to be written over.
      if (byLetter && normalizeKey(key) !== puzzle.solution[target] && !alsoFits(puzzle, target, normalizeKey(key))) return setCursor({ cell: target, dir: active.dir });
      const t = cells.indexOf(target);
      const after = state.letters.slice();
      after[target] = normalizeKey(key);
      // A word that comes out right moves the cursor on (see the effect below).
      if (cells.every((c) => after[c] === puzzle.solution[c])) return;
      // Otherwise on to the next open cell of the word; at its end, stay put.
      // One square at a time, known letters included, so a whole word can be typed straight through.
      const rest = cells.slice(t + 1);
      if (rest.some((c) => !locked.has(c))) setCursor({ cell: rest[0]!, dir: active.dir });
      else {
        const gap = cells.find((c) => !after[c]);
        if (gap !== undefined) setCursor({ cell: gap, dir: active.dir });
      }
    },
    [active, cursor.cell, disabled, locked, onMove, byLetter, puzzle.solution, state.letters],
  );

  // Once the word you're on is finished (typed or by a hint), go on to the next unfinished one.
  const activeIndex = entries.indexOf(active);
  useClueLog(puzzle, state, activeIndex, Boolean(solved));
  useEffect(() => {
    if (!done.has(activeIndex) || done.size === entries.length) return;
    closedAt.current = Date.now();
    const next = entryAfter(entries[activeIndex]!, 1);
    setCursor({ cell: startOf(next), dir: next.dir });
    // Only when the set of finished words changes, not when you tap a finished word.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.done]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keyOf(e);
      if (k === 'back' || isHebrew(k)) return press(k);
      if (k === 'enter') return goEntry(e.shiftKey ? -1 : 1);
      const step = { ArrowUp: -cols, ArrowDown: cols, ArrowLeft: 1, ArrowRight: -1 }[k];
      if (step === undefined) return;
      // To the next square with a letter in it, over whatever stands between.
      const across = Math.abs(step) === 1;
      for (let c = cursor.cell + step; c >= 0 && c < puzzle.solution.length && (!across || Math.floor(c / cols) === Math.floor(cursor.cell / cols)); c += step) {
        const here = entries.filter((x) => x.cells.includes(c));
        if (here.length) return setCursor({ cell: c, dir: (here.find((x) => x.dir === (across ? 'across' : 'down')) ?? here[0]!).dir });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const inActive = new Set(active.cells), breaks = breaksOf(active);

  return (
    <div className="pz cw">
      <div className="cw__clue">
        <button className="cw__nav" onClick={() => goEntry(-1)} aria-label="ההגדרה הקודמת">
          ‹
        </button>
        <p className="cw__text" {...hold}>
          <span className="cw__num">{tiny ? `${active.number} · ` : ''}{DIR_LABEL[active.dir]} {active.dir === 'across' ? '←' : '↓'}
            <span className="cw__count">
              {' · '}
              <bdi dir="ltr">
                {done.size}/{entries.length}
              </bdi>{' '}
              מילים
            </span>
          </span>
          {active.short}{' '}
          {active.parts ? (
            // Laid out left to right with the first word's count on the right, like the slots below.
            <span className="cw__len" dir="ltr" aria-label={`${active.parts.length} מילים: ${active.parts.join(' ו־')} אותיות`}>
              ({[...active.parts].reverse().join(' + ')})
            </span>
          ) : (
            <span className="cw__len is-one">({active.cells.length})</span>
          )}
          <span className="cw__pattern" dir="rtl" role="img" aria-label={`${active.cells.filter((c) => state.letters[c]).length} מתוך ${active.cells.length} אותיות כתובות`}>
            {active.cells.map((c, k) => (
              <span key={c} className={`cw__slot ${state.letters[c] ? 'is-filled' : ''} ${c === cursor.cell ? 'is-here' : ''} ${wrong.has(c) ? 'is-wrong' : ''} ${breaks.has(k) ? 'is-end' : ''}`}>
                {state.letters[c]}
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
              const cut = here.length > 1 && !tiny && fit.u ? cutAt(entries[here[0]!]!.short, entries[here[1]!]!.short, fit.u) : 0.5;
              return (
                <div key={cell} className={`cw__clues ${here.length > 1 ? 'is-two' : ''}`} style={here.length > 1 ? { gridTemplateRows: `${cut}fr ${1 - cut}fr` } : undefined}>
                  {here.map((i, slot) => {
                    const e = entries[i]!;
                    return (
                      <button key={i} aria-label={`${e.short}, ${DIR_LABEL[e.dir]}, ${e.cells.length} אותיות${done.has(i) ? ', נפתרה' : ''}`}
                        className={`cw__def ${e === active ? 'is-on' : ''} ${done.has(i) ? 'is-done' : ''}`} onClick={() => {
                          if (disabled) return;
                          setCursor({ cell: startOf(e), dir: e.dir });
                        }}>
                        <span className={`cw__def-text ${tiny ? 'is-number' : ''}`} style={tiny || !fit.u ? undefined : { fontSize: defSize(e.short, fit.u - 3, (here.length > 1 ? fit.u * (slot ? 1 - cut : cut) : fit.u) - 2) }}>
                          {tiny ? e.number : e.short}
                        </span>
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
              splits.across.has(cell) ? 'is-split-across' : '',
              splits.down.has(cell) ? 'is-split-down' : '',
            ].join(' ');
            return (
              <button key={cell} className={cls} onClick={() => tap(cell)} aria-label={`שורה ${Math.floor(cell / cols) + 1}, טור ${(cell % cols) + 1}: ${letter || 'ריק'}${wrong.has(cell) ? ', לא מתאים' : ''}`}>
                {/* As in a printed תשחץ: only the regular forms, also at the end of a word. */}
                {letter}
              </button>
            );
          })}
          {fit.u > 0 && <Arrows puzzle={puzzle} u={fit.u} active={active} done={done} />}
        </div>
      </div>

      {solved && session && (
        <button className="cw__tell" onClick={() => setReported(active)}>
          ההגדרה ״{active.short}״ לא טובה? לדווח
        </button>
      )}
      <ClueReport entry={reported} onClose={() => setReported(null)} />
      {!solved && device && <NativeKeys />}
      {!solved && !device && (
        <div className="cw__keys" dir="ltr">
          {KEYS.map((row, r) => (
            <div key={r} className="cw__row">
              {row.map((k) => (
                <button key={k} className={`cw__key ${k === 'back' ? 'is-wide' : ''}`} onClick={() => press(keyValue(k))} aria-label={k === 'back' ? 'מחיקה' : k}>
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
          // A nudge about the word she is on; three nudges later, 'show me' fills the square.
          hint: () => {
            // On a word that is already right, help with the next open one instead.
            const e = done.has(activeIndex) ? entryAfter(active, 1) : active;
            if (e !== active) setCursor({ cell: startOf(e), dir: e.dir });
            const gap = e.cells.find((c) => !state.letters[c] && !locked.has(c));
            const cell = (e === active && !state.letters[cursor.cell] ? cursor.cell : (gap ?? e.cells.find((c) => !locked.has(c)) ?? e.cells[0]!));
            if (controls.showNudge) controls.showNudge((lv) => wordNudge(puzzle, state, entries.indexOf(e), lv), { kind: 'reveal', cell });
            else onMove({ kind: 'reveal', cell });
          },
        }}
      >
        <ToolButton label={byLetter ? 'בדיקה לפי אות' : 'בדיקה לפי מילה'} onClick={() => updateSettings({ check: byLetter ? 'word' : 'letter' })} disabled={disabled} active={byLetter}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </ToolButton>
      </GameTools>
    </div>
  );
}

let pen: CanvasRenderingContext2D | null | undefined;
const widths = new Map<string, number>();
/** How wide a word is, in ems, in the face the definitions are set in. */
function widthOf(word: string): number {
  const known = widths.get(word);
  if (known !== undefined) return known;
  pen ??= document.createElement('canvas').getContext('2d');
  if (!pen) return word.length * 0.56;
  pen.font = "600 100px 'Rubik Variable', sans-serif";
  const w = pen.measureText(word).width / 100;
  widths.set(word, w);
  return w;
}
const LINE = 1.06;
/** The largest size at which a definition fits its square with no word broken. */
function defSize(text: string, w: number, h: number): number {
  const words = text.split(' ').map(widthOf);
  for (let size = 14; size > 6.25; size -= 0.25) {
    let lines = 1, x = 0, fits = true;
    for (const em of words) {
      const own = em * size;
      if (own > w) fits = false;
      if (x && x + 0.27 * size + own > w) (lines++), (x = own);
      else x += (x ? 0.27 * size : 0) + own;
    }
    if (fits && lines * LINE * size <= h) return size;
  }
  return 6.25;
}

/** Two definitions in a square: where to cut it so that the smaller one of them is as large as it can be. */
function cutAt(a: string, b: string, u: number): number {
  const worst = (r: number) => Math.min(defSize(a, u - 3, u * r - 2), defSize(b, u - 3, u * (1 - r) - 2));
  return [0.5, 0.42, 0.58, 0.35, 0.65].reduce((best, r) => (worst(r) > worst(best) + 0.4 ? r : best));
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

/** Which half of its clue square a clue sits in: 0 top, 1 bottom, -1 the whole square. */
function slotOf(puzzle: CrosswordPuzzle, e: Entry): number {
  const here = puzzle.clueCells.find((c) => c.cell === e.clueCell)?.entries ?? [];
  return here.length > 1 ? here.indexOf(puzzle.entries.indexOf(e)) : -1;
}

type Pt = readonly [number, number];
interface ArrowShape {
  /** From the clue's edge, round a corner if need be. In squares, inside the answer's first square. */
  readonly pts: readonly Pt[];
  readonly head: 'left' | 'down';
}

/**
 * A clue's arrow: it leaves the clue's own half of its square, so the eye goes from the words
 * straight into the first letter, and it points the way the answer is written. All of it stays
 * in the outer quarter of the answer square, off the letter in the middle.
 */
function arrowShape(arrow: Entry['arrow'], slot: number, low: boolean): ArrowShape {
  // Another arrow already turns in the top corner: this one takes the lower half of the edge.
  const turn = slot === 1 || low ? 0.62 : 0.12;
  const y = slot === 0 ? 0.24 : slot === 1 ? 0.76 : 0.5;
  switch (arrow) {
    case 'w': // straight on to the left
      return { pts: [[1, y], [0.86, y]], head: 'left' };
    case 's': // straight down
      return { pts: [[0.5, 0], [0.5, 0.13]], head: 'down' };
    case 'sw': // down, then left
      return { pts: [[0.89, 0], [0.89, 0.12], [0.74, 0.12]], head: 'left' };
    case 'nw': // up, then left
      return { pts: [[0.89, 1], [0.89, 0.88], [0.74, 0.88]], head: 'left' };
    case 'ws': // left, then down
      return { pts: [[1, turn], [0.88, turn], [0.88, turn + 0.15]], head: 'down' };
    case 'es': // right, then down
      return { pts: [[0, turn], [0.12, turn], [0.12, turn + 0.15]], head: 'down' };
  }
}

/** Where the answer's first square is, in squares from the clue (column 0 on the right). */
const STEP: Record<Entry['arrow'], readonly [number, number]> = { w: [0, 1], s: [1, 0], sw: [1, 0], nw: [-1, 0], ws: [0, 1], es: [0, -1] };

interface Placed {
  readonly stem: string;
  readonly head: string;
}

/** Lays every arrow out: a stem and a solid head. */
function layArrows(puzzle: CrosswordPuzzle, u: number, gap: number): Placed[] {
  const pitch = u + gap;
  const h = Math.max(4.5, u * 0.12);
  return puzzle.entries.map((e) => {
    const cr = Math.floor(e.clueCell / puzzle.cols), cc = e.clueCell % puzzle.cols;
    const [dr, dc] = STEP[e.arrow];
    const x0 = (puzzle.cols - 1 - (cc + dc)) * pitch, y0 = (cr + dr) * pitch;
    const target = (cr + dr) * puzzle.cols + cc + dc;
    const crowded = e.arrow === 'ws' && puzzle.entries.some((o) => o.arrow === 'sw' && o.cells[0] === target);
    const shape = arrowShape(e.arrow, slotOf(puzzle, e), crowded);
    const pts = shape.pts.map(([x, y]) => [x0 + x * u, y0 + y * u] as const);
    const [ex, ey] = pts[pts.length - 1]!;
    return {
      stem: pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(''),
      head: shape.head === 'left' ? `M${ex + h * 0.2} ${ey - h}L${ex - h} ${ey}L${ex + h * 0.2} ${ey + h}Z` : `M${ex - h} ${ey - h * 0.2}L${ex} ${ey + h}L${ex + h} ${ey - h * 0.2}Z`,
    };
  });
}

/** Every clue's arrow, drawn over the grid; the selected clue's in rose, solved ones faded. */
function Arrows({ puzzle, u, active, done }: { puzzle: CrosswordPuzzle; u: number; active: Entry; done: ReadonlySet<number> }) {
  const gap = 1;
  const w = puzzle.cols * u + (puzzle.cols - 1) * gap;
  const hgt = puzzle.rows * u + (puzzle.rows - 1) * gap;
  const arrows = useMemo(() => layArrows(puzzle, u, gap), [puzzle, u]);
  return (
    <svg className="cw__arrows" width={w} height={hgt} viewBox={`0 0 ${w} ${hgt}`} aria-hidden="true">
      {puzzle.entries.map((e, i) => {
        const cls = `${e === active ? 'is-on' : done.has(i) ? 'is-done' : ''} ${slotOf(puzzle, e) === 1 ? 'is-lower' : ''}`;
        return (
          <g key={i} className={cls}>
            <path className="cw__arrow-line" d={arrows[i]!.stem} />
            <path className="cw__arrow-head" d={arrows[i]!.head} />
          </g>
        );
      })}
    </svg>
  );
}
