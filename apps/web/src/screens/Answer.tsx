import type { AnyGameModule } from '@krazy/game-sdk';
import { HEADINGS, wordsFor } from '@krazy/game-places';
import type { ReactNode } from 'react';
import { GAME_COLORS } from '../games/shared/GameTools';

/* What the right answer was, small: for whoever did not get to it. */
const centre = (c: number, cols: number) => `${(c % cols) + 0.5},${Math.floor(c / cols) + 0.5}`;
const Board = ({ rows, cols, children }: { rows: number; cols: number; children: ReactNode }) => (
  <svg className="ans__board" viewBox={`0 0 ${cols} ${rows}`} style={{ aspectRatio: `${cols} / ${rows}` }} role="img" aria-label="הלוח הפתור">
    <path d={[...Array.from({ length: cols + 1 }, (_, i) => `M${i} 0V${rows}`), ...Array.from({ length: rows + 1 }, (_, i) => `M0 ${i}H${cols}`)].join('')} stroke="#4a3a9a" strokeWidth="0.05" />
    {children}
  </svg>
);
const Line = ({ cells, cols, color }: { cells: readonly number[]; cols: number; color: string }) => <polyline points={cells.map((c) => centre(c, cols)).join(' ')} fill="none" stroke={color} strokeWidth="0.42" strokeLinecap="round" strokeLinejoin="round" />;
const numbers = (all: readonly number[], given: readonly unknown[], n: number) =>
  all.map((v, i) => (
    <text key={i} x={(i % n) + 0.5} y={Math.floor(i / n) + 0.76} fontSize="0.72" fontWeight="700" textAnchor="middle" fill={given[i] ? '#a99be0' : '#ffd23f'}>
      {v}
    </text>
  ));

// Each picture knows the puzzle of its own game and no other.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PICS: Readonly<Record<string, (p: any) => ReactNode>> = {
  zip: (p) => (
    <Board rows={p.rows} cols={p.cols}>
      <Line cells={p.solution} cols={p.cols} color="#ff5ca8" />
      {p.checkpoints.map((c: number, i: number) => (
        <text key={c} x={(c % p.cols) + 0.5} y={Math.floor(c / p.cols) + 0.7} fontSize="0.56" fontWeight="700" textAnchor="middle" fill="#fff">
          {i + 1}
        </text>
      ))}
    </Board>
  ),
  flow: (p) => (
    <Board rows={p.rows} cols={p.cols}>
      {p.solution.map((line: number[], k: number) => (
        <Line key={k} cells={line} cols={p.cols} color={GAME_COLORS[k % GAME_COLORS.length]!} />
      ))}
    </Board>
  ),
  nonogram: (p) => (
    <Board rows={p.rows} cols={p.cols}>
      {p.solution.map((v: number, i: number) => (v ? <rect key={i} x={(i % p.cols) + 0.06} y={Math.floor(i / p.cols) + 0.06} width="0.88" height="0.88" fill="#ffd23f" /> : null))}
    </Board>
  ),
  sudoku: (p) => (
    <Board rows={Math.sqrt(p.solution.length)} cols={Math.sqrt(p.solution.length)}>
      {numbers(p.solution, p.givens, Math.sqrt(p.solution.length))}
    </Board>
  ),
  'magic-square': (p) => (
    <Board rows={Math.sqrt(p.solution.length)} cols={Math.sqrt(p.solution.length)}>
      {numbers(p.solution, p.givens, Math.sqrt(p.solution.length))}
    </Board>
  ),
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WORDS: Readonly<Record<string, (p: any) => string>> = {
  'word-search': (p) => p.words.map((w: { word?: string } | string) => (typeof w === 'string' ? w : (w.word ?? ''))).filter(Boolean).join(', '),
  places: (p) => HEADINGS.map((h) => wordsFor(h.id, p.letter)[0]).filter(Boolean).join(', '),
  'escape-room': (p) => p.locks.map((l: { answer: string }) => l.answer).join(' · '),
};
/** Null where there is no one answer, or it was seen along the way. */
export function Answer({ game, board }: { game: AnyGameModule; board: string | undefined }) {
  if (!board || game.meta.id === 'trivia') return null;
  const id = game.meta.id, puzzle = game.deserializePuzzle(board), pic = PICS[id]?.(puzzle), text = pic ? null : (WORDS[id]?.(puzzle) ?? game.describeSolution?.(puzzle));
  if (!pic && !text) return null;
  return (
    <div className="ans">
      <small>התשובה</small>
      {pic ?? <p className={text!.length > 24 ? 'is-long' : ''}>{text}</p>}
    </div>
  );
}
