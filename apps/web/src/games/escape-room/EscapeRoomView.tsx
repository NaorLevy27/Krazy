import type { EscapeMove, EscapePuzzle, EscapeState } from '@krazy/game-escape-room';
import { keyRows, keyValue } from '../shared/hebrewKeys';
import { NativeKeys, useDeviceKeyboard } from '../shared/NativeKeys';
import { displayWord } from '@krazy/lexicon';
import { useCallback, useEffect, useState } from 'react';
import { gx } from '../../app/settings';
import { keyOf } from '../shared/keys';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import '../crossword/crossword.css';
import './escape-room.css';

/** The standard Israeli layout, final letters included. */
const LETTER_KEYS = keyRows();
const DIGIT_KEYS: string[][] = [
  ['1', '2', '3', '4', '5'],
  ['6', '7', '8', '9', '0', 'back'],
];

/** Closed and open differ in shape and colour, also at this size. */
const Padlock = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 20 22" width="20" height="22" aria-hidden="true">
    <path d={open ? 'M5 10V6a4.5 4.5 0 0 1 8.6-1.8' : 'M5.5 10V6.5a4.5 4.5 0 0 1 9 0V10'} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    <rect x="2" y="10" width="16" height="11" rx="2" fill="currentColor" />
    {open ? <path d="m6.5 15.5 2.5 2.5 4.5-4.8" fill="none" stroke="#0b0726" strokeWidth="2.2" /> : <rect x="8.8" y="13.4" width="2.4" height="4.4" rx="1" fill="#0b0726" />}
  </svg>
);

export function EscapeRoomView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<EscapePuzzle, EscapeState, EscapeMove>) {
  const device = useDeviceKeyboard();
  const lock = puzzle.locks[state.at];
  const [typed, setTyped] = useState('');
  const [opened, setOpened] = useState(false);
  const [shake, setShake] = useState(false);
  /** The last answer was wrong, and nothing was typed since. */
  const [missed, setMissed] = useState(false);

  // A lock just opened: clear the input and show it unlocking for a moment.
  useEffect(() => {
    setTyped('');
    if (state.at === 0) return;
    setOpened(true);
    const t = window.setTimeout(() => setOpened(false), 900);
    return () => window.clearTimeout(t);
  }, [state.at]);

  useEffect(() => {
    if (!state.wrong) return setMissed(false);
    setMissed(true);
    setShake(true);
    const t = window.setTimeout(() => setShake(false), 450);
    return () => window.clearTimeout(t);
  }, [state.wrong, state.mistakes]);

  const press = useCallback(
    (key: string) => {
      if (disabled || !lock) return;
      setMissed(false);
      if (key === 'back') return setTyped((t) => t.slice(0, -1));
      setTyped((t) => (t.length < 12 ? t + key : t));
    },
    [disabled, lock],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keyOf(e);
      if (k === 'enter') onMove({ kind: 'answer', text: typed });
      else if (k === 'back' || /^[א-ת0-9]$/.test(k)) press(k);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press, onMove, typed]);

  const shown = lock ? lock.answer.slice(0, state.revealed) : '';

  return (
    <div className="pz er">
      <header className="er__head">
        <h2 className="er__room">{puzzle.room}</h2>
        <div className="er__locks" aria-label={`נפתחו ${state.at} מתוך ${puzzle.locks.length}`}>
          {puzzle.locks.map((_, i) => (
            <span key={i} className={`er__lock ${i < state.at ? 'is-open' : i === state.at ? 'is-now' : ''}`}>
              <Padlock open={i < state.at} />
            </span>
          ))}
        </div>
      </header>

      {solved || !lock ? (
        <div className="er__card er__card--out">
          <span className="er__big">🚪✨</span>
          <p>{puzzle.outro}</p>
        </div>
      ) : (
        <div className={`er__card ${shake ? 'is-shake' : ''} ${opened ? 'is-opened' : ''}`}>
          {state.at === 0 && <p className="er__intro">{puzzle.intro}</p>}
          <p className="er__scene">{lock.scene}</p>
          <div className={`er__lines er__lines--${lock.kind}`} dir={lock.kind === 'code' || lock.kind === 'sequence' ? 'ltr' : 'rtl'}>
            {lock.lines.map((line, i) => (
              <p key={i}>{lock.input === 'letters' && lock.kind === 'cipher' ? displayWord(line) : line}</p>
            ))}
          </div>
          <p className="er__prompt">{gx(lock.prompt)}</p>
          {shown && (
            <p className="er__hint">
              מתחיל ב: <b>{shown}</b>
            </p>
          )}
        </div>
      )}

      {lock && !solved && (
        <>
          <p className="er__missed" role="status">
            {missed && 'לא זה הקוד. אפשר לתקן ולנסות שוב.'}
          </p>
          <div className={`er__answer ${missed ? 'is-missed' : ''}`} dir="ltr">
            <span className="er__typed">{typed || <i>התשובה…</i>}</span>
            <button className="k-btn k-btn--primary er__go" onClick={() => onMove({ kind: 'answer', text: typed })} disabled={!typed || disabled}>
              לפתוח
            </button>
          </div>
          {device ? (
            <NativeKeys key={lock.input} digits={lock.input === 'digits'} />
          ) : (
          <div className="cw__keys" dir="ltr">
            {(lock.input === 'digits' ? DIGIT_KEYS : LETTER_KEYS).map((row, r) => (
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
        </>
      )}
      <GameTools undo={false} controls={controls} />
    </div>
  );
}
