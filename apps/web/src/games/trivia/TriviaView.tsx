import { correctCount, type TriviaMove, type TriviaPuzzle, type TriviaState } from '@krazy/game-trivia';
import { useEffect, useRef, useState } from 'react';
import { keyOf } from '../shared/keys';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import './trivia.css';

const LETTERS = ['א', 'ב', 'ג', 'ד'];

export function TriviaView({ puzzle, state, onMove, disabled, controls }: GameViewProps<TriviaPuzzle, TriviaState, TriviaMove>) {
  // After an answer the question stays up, marked, until "next": that's when it lands.
  const [review, setReview] = useState<number | null>(null);
  const total = puzzle.questions.length;
  const at = review ?? Math.min(state.picks.length, total - 1);
  const q = puzzle.questions[at]!;
  const pick = state.picks[at];
  const answered = pick !== undefined;
  const removed = state.removed[at] ?? [];
  const right = correctCount(puzzle, state);
  const last = at === total - 1;

  const choose = (i: number) => {
    if (disabled || answered || removed.includes(i)) return;
    setReview(state.picks.length);
    onMove({ kind: 'answer', choice: i });
  };

  const keys = useRef({ choose, answered, last });
  keys.current = { choose, answered, last };
  // 1 to 4 or the letter beside an answer, and Enter for the next question.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keyOf(e), q = keys.current, i = /^[1-4]$/.test(k) ? Number(k) - 1 : LETTERS.indexOf(k);
      if (k === 'enter' && q.answered && !q.last) setReview(null);
      else if (i >= 0) q.choose(i);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="pz tv">
      <div className="tv__top">
        <span className="tv__count">
          שאלה {at + 1} מתוך {total}
        </span>
        <span className="tv__score" aria-label={`${right} תשובות נכונות`}>
          ✓ {right}
        </span>
      </div>
      <div className="tv__dots" aria-hidden="true">
        {puzzle.questions.map((qq, i) => {
          const p = state.picks[i];
          return <i key={i} className={p === undefined ? (i === at ? 'is-now' : '') : p === qq.correct ? 'is-right' : 'is-wrong'} />;
        })}
      </div>

      <div className="pz__stage tv__stage">
        <article className="tv__card" key={at}>
          <span className="tv__subject">{q.subject}</span>
          <h2 className="tv__q">{q.text}</h2>
        </article>
        <div className="tv__options" role="radiogroup" aria-label="תשובות">
          {q.options.map((o, i) => {
            const gone = removed.includes(i);
            const cls = answered ? (i === q.correct ? 'is-right' : i === pick ? 'is-wrong' : 'is-dim') : gone ? 'is-gone' : '';
            return (
              <button key={i} role="radio" aria-checked={pick === i} className={`tv__opt ${cls}`} disabled={disabled || answered || gone} onClick={() => choose(i)}>
                <span className="tv__letter">{LETTERS[i]}</span>
                <span>{o}</span>
              </button>
            );
          })}
        </div>
        {answered && (
          <div className={`tv__verdict ${pick === q.correct ? 'is-right' : 'is-wrong'}`} role="status">
            <b>{pick === q.correct ? 'נכון!' : 'לא הפעם'}</b>
            {pick !== q.correct && <span>התשובה: {q.options[q.correct]}</span>}
            {!last && (
              <button className="k-btn k-btn--primary tv__next" onClick={() => setReview(null)}>
                לשאלה הבאה
              </button>
            )}
          </div>
        )}
      </div>

      {!answered && <GameTools undo={false} controls={controls} />}
    </div>
  );
}
