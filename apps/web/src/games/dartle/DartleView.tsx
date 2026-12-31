import { categoryOf, DARTS, OTHER_NAMES, remaining, valueOf, type DartleMove, type DartlePuzzle, type DartleState } from '@krazy/game-dartle';
import { useEffect, useMemo, useRef, useState } from 'react';
import { gx } from '../../app/settings';
import { keyOf } from '../shared/keys';
import { heKey, typedAs } from '../shared/layout';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import { keyRows } from '../shared/hebrewKeys';
import { NativeKeys, useDeviceKeyboard } from '../shared/NativeKeys';
import '../crossword/crossword.css';
import './dartle.css';

const FINALS: Record<string, string> = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
/** For matching: final letters as regular ones, no spaces, quotes or dashes, any case. */
const fold = (s: string) =>
  [...s.toUpperCase()]
    .map((ch) => FINALS[ch] ?? ch)
    .filter((ch) => /[\u05d0-\u05eaA-Z0-9]/.test(ch))
    .join('');

/** What a typed answer points at: the whole name, or one of its words when only one name has it. */
export function matchAnswer(names: readonly string[], typed: string): string[] {
  const t = fold(typed);
  if (!t) return [];
  const exact = names.filter((n) => fold(n) === t || OTHER_NAMES[n]?.some((x) => fold(x) === t));
  if (exact.length) return exact;
  return names.filter((n) => n.split(/[\s־-]+/).some((w) => fold(w) === t));
}

const QWERTY = 'QWERTYUIOPASDFGHJKLZXCVBNM';

export function DartleView({ puzzle, state, onMove, disabled, controls }: GameViewProps<DartlePuzzle, DartleState, DartleMove>) {
  const device = useDeviceKeyboard();
  const cat = categoryOf(puzzle);
  const { left, bounced } = remaining(puzzle, state);
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const names = useMemo(() => cat.items.map(([n]) => n), [cat]);
  // Latin answers (Roman numerals, the English alphabet) get only the letters they use; the rest a Hebrew keyboard.
  const latin = useMemo(() => names.every((n) => /^[A-Za-z]+$/.test(n)), [names]);
  const rows = useMemo(() => {
    if (!latin) return keyRows(false);
    const used = new Set(names.join('').toUpperCase());
    const keys = [...QWERTY].filter((ch) => used.has(ch));
    const per = Math.ceil(keys.length / Math.ceil(keys.length / 9));
    const out: string[][] = [];
    for (let i = 0; i < keys.length; i += per) out.push(keys.slice(i, i + per));
    out[0]!.push('back');
    return out;
  }, [latin, names]);

  const say = (text: string) => {
    setNote(text);
    window.setTimeout(() => setNote((n) => (n === text ? null : n)), 2200);
  };

  const throwIt = () => {
    const hits = matchAnswer(names, typed);
    if (hits.length === 0) return say('זה לא ברשימה של הקטגוריה');
    if (hits.length > 1) return say(gx('יש כמה כאלה. צריך את השם המלא'));
    const name = hits[0]!;
    if (state.darts.includes(name)) return say('כבר זרקת את זה');
    onMove({ kind: 'throw', name });
    setTyped('');
  };

  // A real keyboard works too.
  const throwRef = useRef(throwIt);
  throwRef.current = throwIt;
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      const k = keyOf(e), c = latin ? typedAs(e.key, 'en') : heKey(e.key);
      if (k === 'enter') throwRef.current();
      else if (k === 'back') setTyped((t) => t.slice(0, -1));
      else if (c === ' ' && !e.ctrlKey) e.preventDefault(), setTyped((t) => (t && !t.endsWith(' ') ? `${t} ` : t));
      else if (k && c.length === 1 && /[\u05d0-\u05eaA-Za-z]/.test(c)) setTyped((t) => t + (latin ? c.toUpperCase() : c));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, latin]);

  const press = (k: string) => {
    if (k === 'back') setTyped((t) => t.slice(0, -1));
    else if (k === 'space') setTyped((t) => (t && !t.endsWith(' ') ? `${t} ` : t));
    else setTyped((t) => t + k);
  };

  return (
    <div className="pz dt">
      <div className="dt__head">
        <p className="dt__cat">{cat.title}</p>
        <p className="dt__what">{cat.line}</p>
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
                  <b>{bounced[i] ? `${valueOf(puzzle, name)} · ניתז` : `שווה ${valueOf(puzzle, name)}`}</b>
                </>
              ) : (
                <span className="dt__empty">חץ {i + 1}</span>
              )}
            </li>
          );
        })}
      </ol>
      {!disabled && (
        <div className="dt__input">
          {state.hint && <p className="dt__hint">{gx('רמז: אפשר לנסות את')} {state.hint}</p>}
          <div className="dt__typed" dir={latin ? 'ltr' : 'rtl'} aria-live="polite">
            {typed || <span className="dt__placeholder">{gx(latin ? 'כאן מקלידים תשובה' : 'כאן כותבים תשובה מהקטגוריה')}</span>}
          </div>
          {note && <p className="dt__note" role="status">{note}</p>}
          {device ? (
            <NativeKeys enterLabel="לזרוק 🎯" enterDisabled={!typed.trim()} />
          ) : (
          <div className="cw__keys" dir="ltr">
            {rows.map((row, r) => (
              <div key={r} className="cw__row">
                {row.map((k) => (
                  <button key={k} className={`cw__key ${k === 'back' ? 'is-wide' : ''}`} onClick={() => press(k)} aria-label={k === 'back' ? 'מחיקה' : k}>
                    {k === 'back' ? '⌫' : k}
                  </button>
                ))}
              </div>
            ))}
            <div className="cw__row">
              {!latin && (
                <button className="cw__key dt__space" onClick={() => press('space')} aria-label="רווח">
                  רווח
                </button>
              )}
              <button className="cw__key dt__throw" onClick={throwIt} disabled={!typed.trim()}>
                לזרוק 🎯
              </button>
            </div>
          </div>
          )}
        </div>
      )}
      <GameTools undo={false} controls={controls} />
    </div>
  );
}
