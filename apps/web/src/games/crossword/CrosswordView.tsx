import { lockedCells, wordNudge, type CrosswordMove, type CrosswordPuzzle, type CrosswordState, type Entry } from '@krazy/game-crossword';
import { keyRows, keyValue } from '../shared/hebrewKeys';
import { NativeKeys, useDeviceKeyboard } from '../shared/NativeKeys';
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools, ToolButton } from '../shared/GameTools';
import { useFit } from '../shared/useFit';
import './crossword.css';

/** The standard Israeli layout, final letters included. */
const KEYS = keyRows(false, false);

const DIR_LABEL = { across: 'מאוזן', down: 'מאונך' } as const;

export function CrosswordView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<CrosswordPuzzle, CrosswordState, CrosswordMove>) {
  const device = useDeviceKeyboard();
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
          {active.short}{' '}
          {active.parts ? (
            // Laid out left to right with the first word's count on the right, like the slots below.
            <span className="cw__len" dir="ltr" aria-label={`${active.parts.length} מילים: ${active.parts.join(' ו־')} אותיות`}>
              ({[...active.parts].reverse().join(' + ')})
            </span>
          ) : (
            <span className="cw__len">({active.cells.length})</span>
          )}
          <span className="cw__pattern" dir="rtl" aria-label="האותיות שכבר במילה">
            {active.cells.map((c, k) => (
              <span key={c} className="cw__slot-wrap">
                <span className={`cw__slot ${state.letters[c] ? 'is-filled' : ''} ${c === (pin ?? cursor.cell) ? 'is-here' : ''} ${wrong.has(c) ? 'is-wrong' : ''}`}>
                  {state.letters[c] || '_'}
                </span>
                {breaksOf(active).has(k) && <span className="cw__gap" aria-label="רווח בין מילים" />}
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
              splits.across.has(cell) ? 'is-split-across' : '',
              splits.down.has(cell) ? 'is-split-down' : '',
            ].join(' ');
            return (
              <button key={cell} className={cls} onClick={() => tap(cell)} aria-label={`משבצת ${cell}`}>
                {letter ?? ''}
                {cell === pin && <LockMark />}
              </button>
            );
          })}
          {fit.u > 0 && <Arrows puzzle={puzzle} u={fit.u} active={active} done={done} />}
        </div>
      </div>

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
          hint: () =>
            controls.showNudge
              ? controls.showNudge((lv) => wordNudge(puzzle, state, activeIndex, lv), { kind: 'reveal', cell: pin ?? cursor.cell })
              : onMove({ kind: 'reveal', cell: pin ?? cursor.cell }),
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

/** Which half of its clue square a clue sits in: 0 top, 1 bottom, -1 the whole square. */
function slotOf(puzzle: CrosswordPuzzle, e: Entry): number {
  const here = puzzle.clueCells.find((c) => c.cell === e.clueCell)?.entries ?? [];
  return here.length > 1 ? here.indexOf(puzzle.entries.indexOf(e)) : -1;
}

type Pt = readonly [number, number];
interface ArrowShape {
  readonly pts: readonly Pt[];
  readonly head: 'left' | 'down';
}

/**
 * A clue's arrow, in units of one square (0..1 inside the answer's first square), with
 * alternatives to fall back on when another arrow already sits there. It stays inside that
 * square, against the edge it shares with the clue (or in the corner a bent arrow turns in),
 * so it never crosses a grid line and stays clear of the letter in the middle.
 */
function arrowShapes(arrow: Entry['arrow'], slot: number): readonly ArrowShape[] {
  const e = 0.05;
  const yS = slot === 0 ? 0.25 : slot === 1 ? 0.75 : 0.5;
  const xS = slot === 0 ? 0.62 : slot === 1 ? 0.34 : 0.5;
  switch (arrow) {
    case 'w': // answer to the left: just inside its right edge, at the clue's own height
      return [0, 0.13, -0.13, 0.25, -0.25].map((d) => ({ pts: [[1 - e, yS + d], [0.8, yS + d]] as Pt[], head: 'left' as const }));
    case 's': // answer below: just inside its top edge
      return [0, -0.14, 0.14, -0.24, 0.24].map((d) => ({ pts: [[xS + d, e], [xS + d, 0.21]] as Pt[], head: 'down' as const }));
    case 'sw': // below, then left: turns near the top edge
      return [
        { pts: [[0.88, e], [0.88, 0.15], [0.72, 0.15]], head: 'left' },
        { pts: [[0.5, e], [0.5, 0.15], [0.34, 0.15]], head: 'left' },
        { pts: [[0.88, e], [0.88, 0.3], [0.72, 0.3]], head: 'left' },
      ];
    case 'nw': // above, then left: turns near the bottom edge
      return [
        { pts: [[0.88, 1 - e], [0.88, 0.85], [0.72, 0.85]], head: 'left' },
        { pts: [[0.5, 1 - e], [0.5, 0.85], [0.34, 0.85]], head: 'left' },
      ];
    case 'ws': {
      // left, then down: turns near the right edge
      const y = slot === 1 ? 0.56 : 0.14;
      return [y, y === 0.14 ? 0.56 : 0.14, 0.36].map((yy) => ({ pts: [[1 - e, yy], [0.88, yy], [0.88, yy + 0.22]] as Pt[], head: 'down' as const }));
    }
    case 'es': {
      // right, then down: turns near the left edge
      const y = slot === 1 ? 0.56 : 0.14;
      return [y, y === 0.14 ? 0.56 : 0.14, 0.36].map((yy) => ({ pts: [[e, yy], [0.12, yy], [0.12, yy + 0.22]] as Pt[], head: 'down' as const }));
    }
  }
}

/** Where the answer's first square is, in squares from the clue (column 0 on the right). */
const STEP: Record<Entry['arrow'], readonly [number, number]> = { w: [0, 1], s: [1, 0], sw: [1, 0], nw: [-1, 0], ws: [0, 1], es: [0, -1] };

interface Placed {
  readonly d: string;
  readonly box: readonly [number, number, number, number];
}

const HEAD = 0.075;

function boxOf(pts: readonly Pt[]): [number, number, number, number] {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs) - HEAD, Math.min(...ys) - HEAD, Math.max(...xs) + HEAD, Math.max(...ys) + HEAD];
}

const overlap = (a: readonly number[], b: readonly number[]) => a[0]! < b[2]! && b[0]! < a[2]! && a[1]! < b[3]! && b[1]! < a[3]!;

/** Lays every arrow out, giving way where two would meet in the same square. */
function layArrows(puzzle: CrosswordPuzzle, u: number, gap: number): Placed[] {
  const pitch = u + gap;
  const inCell = new Map<number, (readonly number[])[]>();
  const h = Math.max(2.5, u * HEAD);
  return puzzle.entries.map((e) => {
    const cr = Math.floor(e.clueCell / puzzle.cols), cc = e.clueCell % puzzle.cols;
    const [dr, dc] = STEP[e.arrow];
    const tr = cr + dr, tc = cc + dc;
    const key = tr * puzzle.cols + tc;
    const taken = inCell.get(key) ?? [];
    const options = arrowShapes(e.arrow, slotOf(puzzle, e));
    const pick = options.find((o) => !taken.some((t) => overlap(boxOf(o.pts), t))) ?? options[0]!;
    inCell.set(key, [...taken, boxOf(pick.pts)]);
    const x0 = (puzzle.cols - 1 - tc) * pitch, y0 = tr * pitch;
    const pts = pick.pts.map(([x, y]) => [x0 + x * u, y0 + y * u] as const);
    const [ex, ey] = pts[pts.length - 1]!;
    const head = pick.head === 'left' ? `M${ex + h} ${ey - h}L${ex} ${ey}L${ex + h} ${ey + h}` : `M${ex - h} ${ey - h}L${ex} ${ey}L${ex + h} ${ey - h}`;
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
    const b = boxOf(pts.map(([x, y]) => [(x - x0) / u, (y - y0) / u]));
    return { d: line + head, box: [x0 + b[0] * u, y0 + b[1] * u, x0 + b[2] * u, y0 + b[3] * u] };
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
        const cls = e === active ? 'is-on' : done.has(i) ? 'is-done' : '';
        return (
          <g key={i} className={cls}>
            <path className="cw__arrow-line" d={arrows[i]!.d} />
          </g>
        );
      })}
    </svg>
  );
}
