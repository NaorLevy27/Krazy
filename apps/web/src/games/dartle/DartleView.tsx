import { categoryOf, DARTS, remaining, valueOf, type DartleMove, type DartlePuzzle, type DartleState } from '@krazy/game-dartle';
import { useMemo, useState } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import './dartle.css';

export function DartleView({ puzzle, state, onMove, disabled, controls }: GameViewProps<DartlePuzzle, DartleState, DartleMove>) {
  const cat = categoryOf(puzzle);
  const { left, bounced } = remaining(puzzle, state);
  const [q, setQ] = useState('');
  const names = useMemo(() => cat.items.map(([n]) => n).sort((a, b) => a.localeCompare(b, 'he')), [cat]);
  const shown = names.filter((n) => !state.darts.includes(n) && (!q || n.includes(q.trim())));

  return (
    <div className="pz dt">
      <div className="dt__head">
        <p className="dt__cat">{cat.title}</p>
        <p className="dt__what">כל תשובה שווה את ה{cat.value} שלה</p>
        <div className="dt__board" aria-label={`נשאר ${left}`}>
          <span className="dt__left">{left}</span>
          <span className="dt__of">מתוך {puzzle.target}</span>
        </div>
      </div>
      <ol className="dt__darts">
        {Array.from({ length: DARTS }, (_, i) => {
          const name = state.darts[i];
          return (
            <li key={i} className={name ? (bounced[i] ? 'is-bounce' : 'is-hit') : ''}>
              {name ? (
                <>
                  <span>{name}</span>
                  <b dir="ltr">{bounced[i] ? `${valueOf(puzzle, name)} · ניתז` : `−${valueOf(puzzle, name)}`}</b>
                </>
              ) : (
                <span className="dt__empty">חץ {i + 1}</span>
              )}
            </li>
          );
        })}
      </ol>
      {!disabled && (
        <>
          {names.length > 16 && <input className="dt__search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש…" dir="rtl" />}
          <ul className="dt__chips">
            {shown.map((n) => (
              <li key={n}>
                <button className={state.hint === n ? 'is-hint' : ''} onClick={() => (onMove({ kind: 'throw', name: n }), setQ(''))}>
                  {n}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <GameTools controls={{ ...controls, canUndo: false }} />
    </div>
  );
}
