import { current, LIVES, type GlanceMove, type GlancePuzzle, type GlanceState } from '@krazy/game-glance';
import { useEffect, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools, ToolButton } from '../shared/GameTools';
import './glance.css';

export function GlanceView({ puzzle, state, onMove, disabled, won, paused, controls }: GameViewProps<GlancePuzzle, GlanceState, GlanceMove>) {
  const over = state.round >= puzzle.rounds.length || state.lives <= 0;
  const target = over ? [] : current(puzzle, state);
  const [showing, setShowing] = useState(false);
  const [busy, setBusy] = useState(true);
  const [wrong, setWrong] = useState<number | null>(null);
  /** After a miss: a moment to see it before the next pattern. */
  const [missed, setMissed] = useState(false);
  const [again, setAgain] = useState(0);

  // Each new round, or a retry, shows its pattern first: longer patterns stay a little longer.
  const roundKey = `${state.round}-${state.attempt}`;
  useEffect(() => setAgain(0), [roundKey]);
  useEffect(() => {
    if (over || paused) return;
    const show = 1100 + target.length * (puzzle.difficulty === 5 ? 190 : 150);
    const wait = state.attempt > 0 && again === 0 ? 800 : state.round > 0 ? 350 : 250;
    setShowing(false);
    setMissed(wait === 800);
    const on = window.setTimeout(() => (setMissed(false), setShowing(true)), wait);
    const off = window.setTimeout(() => setShowing(false), wait + show);
    setBusy(true);
    const free = window.setTimeout(() => setBusy(false), wait + show);
    return () => [on, off, free].forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, over, paused, again]);

  const tap = (cell: number) => {
    if (disabled || busy || over || paused) return;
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
        {!puzzle.endless && <span className="gc__lives" aria-label={`${state.lives} לבבות`}>
          {Array.from({ length: LIVES }, (_, k) => (
            <i key={k} className={k < state.lives ? 'is-on' : ''}>
              ♥
            </i>
          ))}
        </span>}
      </div>
      <p className="gc__status">{won ? 'זיכרון של פיל!' : over ? 'נגמרו הלבבות' : missed ? 'לא זו. דוגמה חדשה מיד…' : busy ? 'להסתכל…' : `לגעת ב־${target.length - state.hit.length} משבצות`}</p>
      <div className="pz__stage">
        <div className={`gc__grid ${showing ? 'is-showing' : ''}`} style={{ '--n': puzzle.size } as CSSProperties}>
          {Array.from({ length: puzzle.size * puzzle.size }, (_, i) => (
            <button
              key={i}
              className={`gc__cell ${(showing && target.includes(i)) || state.hit.includes(i) ? 'is-lit' : ''} ${wrong === i ? 'is-wrong' : ''}`}
              onClick={() => tap(i)}
              aria-label={`שורה ${Math.floor(i / puzzle.size) + 1}, טור ${(i % puzzle.size) + 1}${state.hit.includes(i) ? ', נמצאה' : showing && target.includes(i) ? ', מוארת' : ''}`}
            />
          ))}
        </div>
      </div>
      <GameTools undo={false} controls={{ ...controls, canHint: controls.canHint && !busy }}>
        {state.hit.length === 0 && again < 1 && (
          <ToolButton label="להראות שוב" onClick={() => setAgain((n) => n + 1)} disabled={disabled || busy}>
            👁
          </ToolButton>
        )}
      </GameTools>
    </div>
  );
}
