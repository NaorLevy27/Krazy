import { LIVES, type SequenceMove, type SequencePuzzle, type SequenceState } from '@krazy/game-sequence';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { sfx } from '../../app/sound';
import { GAME_COLORS, GameTools } from '../shared/GameTools';
import '../glance/glance.css';
import './sequence.css';

const COLS: Record<number, number> = { 4: 2, 6: 3, 9: 3 };

export function SequenceView({ puzzle, state, onMove, disabled, won, paused, controls }: GameViewProps<SequencePuzzle, SequenceState, SequenceMove>) {
  const over = state.length > puzzle.steps.length || state.lives <= 0;
  const [bad, setBad] = useState<number | null>(null);
  const [lit, setLit] = useState<number | null>(null);
  const [playing, setPlaying] = useState(true);
  const timers = useRef<number[]>([]);
  const seen = useRef(state.mistakes);

  // A new round, or a retry after a miss, plays the sequence so far.
  const roundKey = `${state.length}-${state.mistakes}`;
  useEffect(() => {
    if (over || paused) return;
    timers.current.forEach(window.clearTimeout);
    const gap = Math.max(300, 620 - state.length * 24);
    // After a miss, a moment to see it before the sequence starts over.
    const lead = state.mistakes > 0 && state.mistakes !== seen.current ? 1000 : 450;
    seen.current = state.mistakes;
    setPlaying(true);
    const steps = puzzle.steps.slice(0, state.length);
    timers.current = [
      ...steps.flatMap((pad, k) => [
        window.setTimeout(() => (setLit(pad), sfx.pad(pad)), lead + k * gap),
        window.setTimeout(() => setLit(null), lead + k * gap + gap * 0.62),
      ]),
      window.setTimeout(() => setPlaying(false), lead + steps.length * gap),
    ];
    return () => timers.current.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, over, paused]);

  const press = (pad: number) => {
    if (disabled || playing || over || paused) return;
    if (puzzle.steps[state.at] !== pad) {
      setBad(pad);
      window.setTimeout(() => setBad(null), 700);
      return onMove({ kind: 'press', pad });
    }
    sfx.pad(pad);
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
        {!puzzle.endless && <span className="gc__lives" aria-label={`${state.lives} לבבות`}>
          {Array.from({ length: LIVES }, (_, k) => (
            <i key={k} className={k < state.lives ? 'is-on' : ''}>
              ♥
            </i>
          ))}
        </span>}
      </div>
      <p className="gc__status">{won ? 'כל הרצף!' : over ? 'נגמרו הלבבות' : bad !== null ? 'לא זה. מההתחלה…' : playing ? 'להסתכל ולהקשיב…' : `תורך: ${state.at} מתוך ${state.length}`}</p>
      <div className="pz__stage">
        <div className="sq__pads" style={{ '--cols': COLS[puzzle.pads] ?? 3, '--rows': Math.ceil(puzzle.pads / (COLS[puzzle.pads] ?? 3)) } as CSSProperties}>
          {Array.from({ length: puzzle.pads }, (_, pad) => (
            <button
              key={pad}
              className={`sq__pad ${lit === pad ? 'is-lit' : ''} ${bad === pad ? 'is-wrong' : ''}`}
              style={{ '--c': GAME_COLORS[pad % GAME_COLORS.length] } as CSSProperties}
              onClick={() => press(pad)}
              aria-label={`כפתור ${pad + 1}`}
            />
          ))}
        </div>
      </div>
      <GameTools undo={false} controls={{ ...controls, canHint: controls.canHint && !playing }} />
    </div>
  );
}
