import { current, LIVES, type GlanceMove, type GlancePuzzle, type GlanceState } from '@krazy/game-glance';
import { useEffect, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import './glance.css';

export function GlanceView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<GlancePuzzle, GlanceState, GlanceMove>) {
  const over = state.round >= puzzle.rounds.length || state.lives <= 0;
  const target = over ? [] : current(puzzle, state);
  const [showing, setShowing] = useState(true);
  const [wrong, setWrong] = useState<number | null>(null);

  // Each new round, or a retry, shows its pattern first: longer patterns stay a little longer.
  const roundKey = `${state.round}-${state.attempt}`;
  useEffect(() => {
    if (over) return;
    setShowing(true);
    const t = window.setTimeout(() => setShowing(false), 1100 + target.length * 130);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, over]);

  const tap = (cell: number) => {
    if (disabled || showing || over) return;
    if (!target.includes(cell)) {
      setWrong(cell);
      window.setTimeout(() => setWrong(null), 500);
    }
    onMove({ kind: 'tap', cell });
  };

  return (
    <div className="pz gc">
      <div className="gc__top">
        <span>
          סיבוב {Math.min(state.round + 1, puzzle.rounds.length)} מתוך {puzzle.rounds.length}
        </span>
        <span className="gc__lives" aria-label={`${state.lives} לבבות`}>
          {Array.from({ length: LIVES }, (_, k) => (
            <i key={k} className={k < state.lives ? 'is-on' : ''}>
              ♥
            </i>
          ))}
        </span>
      </div>
      <p className="gc__status">{solved ? 'זיכרון של פיל!' : over ? 'נגמרו הלבבות' : showing ? 'להסתכל…' : `לגעת ב־${target.length - state.hit.length} משבצות`}</p>
      <div className="pz__stage">
        <div className={`gc__grid ${showing ? 'is-showing' : ''}`} style={{ '--n': puzzle.size } as CSSProperties}>
          {Array.from({ length: puzzle.size * puzzle.size }, (_, i) => (
            <button
              key={i}
              className={`gc__cell ${(showing && target.includes(i)) || state.hit.includes(i) ? 'is-lit' : ''} ${wrong === i ? 'is-wrong' : ''}`}
              onClick={() => tap(i)}
              aria-label={`משבצת ${i + 1}`}
            />
          ))}
        </div>
      </div>
      <GameTools controls={{ ...controls, canUndo: false, canHint: controls.canHint && !showing }} />
    </div>
  );
}
