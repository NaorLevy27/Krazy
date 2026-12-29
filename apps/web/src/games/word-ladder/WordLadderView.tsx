import type { LadderError, LadderMove, LadderPuzzle, LadderState } from '@krazy/game-word-ladder';
import { keyRows, keyValue } from '../shared/hebrewKeys';
import { NativeKeys, useDeviceKeyboard } from '../shared/NativeKeys';
import { displayWord, normalize } from '@krazy/lexicon';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import '../crossword/crossword.css';
import './word-ladder.css';

/** The standard Israeli layout, final letters included. */
const KEYS = keyRows(true);

const ERRORS: Record<LadderError, string> = {
  'not-word': 'המילה הזאת לא ברשימה',
  rare: 'מילה נדירה. עוד לחיצה על ״אישור״ ונקבל אותה',
  'not-one': 'צריך לשנות אות אחת בדיוק',
  repeat: 'המילה הזו כבר בסולם',
  short: 'חסרות אותיות',
};

function Row({ word, prev, target, kind }: { word: string; prev?: string; target?: string; kind?: string }) {
  const letters = [...displayWord(word).padEnd(4, ' ')];
  const norm = normalize(word);
  return (
    <div className={`wl__row ${kind ?? ''}`}>
      {letters.map((ch, i) => {
        const changed = prev !== undefined && norm[i] !== prev[i];
        const match = target !== undefined && norm[i] === target[i];
        return (
          <span key={i} className={`wl__tile ${changed ? 'is-changed' : ''} ${match ? 'is-match' : ''} ${ch.trim() ? 'is-full' : ''}`}>
            {ch}
          </span>
        );
      })}
    </div>
  );
}

export function WordLadderView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<LadderPuzzle, LadderState, LadderMove>) {
  const device = useDeviceKeyboard();
  const [typed, setTyped] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const last = state.chain[state.chain.length - 1] ?? puzzle.start;

  useEffect(() => {
    if (!state.error) return setToast(null);
    setToast(ERRORS[state.error]);
    const t = window.setTimeout(() => setToast(null), state.error === 'rare' ? 3500 : 1900);
    return () => window.clearTimeout(t);
  }, [state.error, state.errorSeq, state.moves]);

  useEffect(() => {
    setTyped('');
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' });
  }, [state.chain.length]);

  const press = useCallback(
    (key: string) => {
      if (disabled) return;
      if (key === 'back') return setTyped((t) => t.slice(0, -1));
      if (key === 'enter') return onMove({ kind: 'word', word: typed });
      setTyped((t) => (t.length < 4 ? t + key : t));
    },
    [disabled, onMove, typed],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') press('back');
      else if (e.key === 'Enter') press('enter');
      else if (/^[א-ת]$/.test(e.key)) press(e.key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press]);

  return (
    <div className="pz wl">
      <p className="wl__par">
        אפשר ב־<b>{puzzle.par}</b> צעדים · עשית <b>{state.chain.length}</b>
        {solved && state.chain.length < puzzle.par && ' · מצאת קיצור דרך!'}
      </p>
      <div className="wl__ladder" ref={list} style={{ '--rows': state.chain.length + (solved ? 1 : 3) } as CSSProperties}>
        <Row word={puzzle.start} target={puzzle.target} kind="is-start" />
        {state.chain.map((w, i) => (
          <Row key={i} word={w} prev={i === 0 ? puzzle.start : state.chain[i - 1]} target={puzzle.target} kind={w === puzzle.target ? 'is-goal' : ''} />
        ))}
        {!solved && (
          <>
            <Row word={typed} kind="is-input" />
            <span className="wl__way">⋮ עד המילה</span>
            <Row word={puzzle.target} target={last} kind="is-target" />
          </>
        )}
      </div>
      {toast && <div className="wl__toast" role="status">{toast}</div>}
      {device ? (
        <NativeKeys enterLabel="אישור" enterDisabled={disabled} />
      ) : (
      <div className="cw__keys wl__keys" dir="ltr">
        {KEYS.map((row, r) => (
          <div key={r} className="cw__row">
            {row.map((k) => (
              <button
                key={k}
                className={`cw__key ${k === 'back' || k === 'enter' ? 'is-wide' : ''}`}
                onClick={() => press(keyValue(k))}
                disabled={disabled}
                aria-label={k === 'back' ? 'מחיקה' : k === 'enter' ? 'אישור' : k}
              >
                {k === 'back' ? '⌫' : k === 'enter' ? 'אישור' : k}
              </button>
            ))}
          </div>
        ))}
      </div>
      )}
      <GameTools controls={controls} />
    </div>
  );
}
