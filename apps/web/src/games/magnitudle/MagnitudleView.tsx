import { magnitudeHint, points, question, ROUND, spell, total, verdict, type MagnitudleMove, type MagnitudlePuzzle, type MagnitudleState } from '@krazy/game-magnitudle';
import { useEffect, useRef, useState } from 'react';
import { keyOf } from '../shared/keys';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import './magnitudle.css';

const SCALES: [string, number][] = [
  ['אלף', 1e3],
  ['מיליון', 1e6],
  ['מיליארד', 1e9],
  ['טריליון', 1e12],
];
const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];

/** A typed number with an optional scale word: "3.5" + מיליון. */
function valueOf(text: string, scale: number): number {
  const n = Number(text);
  return Number.isFinite(n) ? n * scale : NaN;
}

export function MagnitudleView({ puzzle, state, onMove, disabled, controls }: GameViewProps<MagnitudlePuzzle, MagnitudleState, MagnitudleMove>) {
  const [text, setText] = useState('');
  const [scale, setScale] = useState(1);
  const k = state.guesses.length;
  const over = disabled || k >= ROUND;
  const current = k < ROUND ? question(puzzle, k) : null;
  const value = valueOf(text, scale);

  const press = (d: string) => {
    if (d === 'back') return setText((t) => t.slice(0, -1));
    if (d === '.' && (text.includes('.') || !text)) return;
    if (text.replace('.', '').length >= 12) return;
    setText((t) => (t === '0' && d !== '.' ? d : t + d));
  };
  const submit = () => {
    if (!(value > 0)) return;
    onMove({ kind: 'guess', value });
    setText('');
    setScale(1);
  };

  const keys = useRef({ press, submit, over });
  keys.current = { press, submit, over };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keyOf(e), q = keys.current;
      if (q.over) return;
      if (k === 'enter') q.submit();
      else if (k === 'back' || /^[0-9.]$/.test(k)) q.press(k);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="pz mg">
      <div className="mg__score" aria-live="polite">
        <span>
          שאלה {Math.min(k + 1, ROUND)} מתוך {ROUND}
        </span>
        <b>{total(puzzle, state)} נק׳</b>
      </div>

      {current && !over ? (
        <div className="mg__card">
          <p className="mg__q">{current[0]}</p>
          <p className="mg__unit">ביחידות: {current[2]}</p>
          {state.hinted.includes(k) && <p className="mg__hint">רמז: {magnitudeHint(current[1])}</p>}
          <p className={`mg__entry ${text ? '' : 'is-empty'}`} dir="rtl">
            {text ? Number(text).toLocaleString('he-IL', { maximumFractionDigits: 3 }) : 'הניחוש שלך'}
            {scale > 1 && text && <span className="mg__scale"> {spell(scale)}</span>}
          </p>
        </div>
      ) : null}

      <ol className="mg__list">
        {state.guesses.map((g, i) => {
          const [q, a, unit] = question(puzzle, i);
          const pts = points(puzzle, i, g, state.hinted.includes(i));
          return (
            <li key={i} className={pts >= 80 ? 'is-good' : pts === 0 ? 'is-off' : ''}>
              <span className="mg__lq">{q}</span>
              <span className="mg__la">
                {a.toLocaleString('he-IL')} {unit} · ניחשת {g.toLocaleString('he-IL', { maximumFractionDigits: 2 })} · {verdict(a, g)}
              </span>
              <b>{pts}</b>
            </li>
          );
        })}
      </ol>

      {!over && (
        <>
          <div className="mg__scales">
            {SCALES.map(([name, v]) => (
              <button key={name} className={scale === v ? 'is-on' : ''} onClick={() => setScale(scale === v ? 1 : v)}>
                {name}
              </button>
            ))}
          </div>
          <div className="mg__pad" dir="ltr">
            {DIGITS.map((d) => (
              <button key={d} className="mg__key" onClick={() => press(d)} aria-label={d === 'back' ? 'מחיקה' : d}>
                {d === 'back' ? '⌫' : d}
              </button>
            ))}
          </div>
          <button className="mg__go" onClick={submit} disabled={!(value > 0)}>
            ניחוש
          </button>
        </>
      )}
      <GameTools undo={false} controls={controls} />
    </div>
  );
}
