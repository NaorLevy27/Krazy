import { LIVES, type SequenceMove, type SequencePuzzle, type SequenceState } from '@krazy/game-sequence';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { GAME_COLORS, GameTools } from '../shared/GameTools';
import '../glance/glance.css';
import './sequence.css';

const COLS: Record<number, number> = { 4: 2, 6: 3, 9: 3 };

export function SequenceView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<SequencePuzzle, SequenceState, SequenceMove>) {
  const over = solved || state.lives <= 0;
  const [lit, setLit] = useState<number | null>(null);
  const [playing, setPlaying] = useState(true);
  const timers = useRef<number[]>([]);

  // A new round, or a retry after a miss, plays the sequence so far.
  const roundKey = `${state.length}-${state.lives}`;
  useEffect(() => {
    if (over) return;
    timers.current.forEach(window.clearTimeout);
    const gap = Math.max(380, 640 - state.length * 15);
    setPlaying(true);
    const steps = puzzle.steps.slice(0, state.length);
    timers.current = [
      ...steps.flatMap((pad, k) => [
        window.setTimeout(() => setLit(pad), 600 + k * gap),
        window.setTimeout(() => setLit(null), 600 + k * gap + gap * 0.6),
      ]),
      window.setTimeout(() => setPlaying(false), 600 + steps.length * gap),
    ];
    return () => timers.current.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, over]);

  const press = (pad: number) => {
    if (disabled || playing || over) return;
    setLit(pad);
    window.setTimeout(() => setLit((l) => (l === pad ? null : l)), 220);
    onMove({ kind: 'press', pad });
  };

  return (
    <div className="pz sq">
      <div className="gc__top">
        <span>
          רצף של {Math.min(state.length, puzzle.steps.length)} · יעד {puzzle.steps.length}
        </span>
        <span className="gc__lives" aria-label={`${state.lives} לבבות`}>
          {Array.from({ length: LIVES }, (_, k) => (
            <i key={k} className={k < state.lives ? 'is-on' : ''}>
              ♥
            </i>
          ))}
        </span>
      </div>
      <p className="gc__status">{solved ? 'כל הרצף!' : over ? 'נגמרו הלבבות' : playing ? 'להקשיב ולהסתכל…' : `תורך: ${state.at} מתוך ${state.length}`}</p>
      <div className="pz__stage">
        <div className="sq__pads" style={{ '--cols': COLS[puzzle.pads] ?? 3, '--rows': Math.ceil(puzzle.pads / (COLS[puzzle.pads] ?? 3)) } as CSSProperties}>
          {Array.from({ length: puzzle.pads }, (_, pad) => (
            <button
              key={pad}
              className={`sq__pad ${lit === pad ? 'is-lit' : ''}`}
              style={{ '--c': GAME_COLORS[pad % GAME_COLORS.length] } as CSSProperties}
              onClick={() => press(pad)}
              aria-label={`כפתור ${pad + 1}`}
            />
          ))}
        </div>
      </div>
      <GameTools controls={{ ...controls, canUndo: false, canHint: controls.canHint && !playing }} />
    </div>
  );
}
