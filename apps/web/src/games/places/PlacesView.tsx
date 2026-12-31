import { fits, HEADINGS, type Heading, type PlacesMove, type PlacesPuzzle, type PlacesState } from '@krazy/game-places';
import { useEffect, useState } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import { typedAs } from '../shared/layout';
import { keyRows } from '../shared/hebrewKeys';
import { useDeviceKeyboard } from '../shared/NativeKeys';
import '../crossword/crossword.css';
import '../../styles/tables.css';

const KEYS = keyRows(false);

export function PlacesView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<PlacesPuzzle, PlacesState, PlacesMove>) {
  const device = useDeviceKeyboard();
  const [text, setText] = useState<Partial<Record<Heading, string>>>({});
  const [at, setAt] = useState<Heading>('land');
  const have = Object.keys(state.right).length;
  const nextOpen = (from: Heading) => {
    const i = HEADINGS.findIndex((h) => h.id === from);
    return HEADINGS.map((_, k) => HEADINGS[(i + 1 + k) % HEADINGS.length]!.id).find((h) => !state.right[h] && h !== from) ?? from;
  };
  // A word that was taken moves on to the next heading by itself.
  useEffect(() => {
    if (state.right[at]) setAt(nextOpen(at));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.right]);
  const put = (h: Heading, v: string) => setText((was) => ({ ...was, [h]: (v && !was[h] && v[0] !== puzzle.letter ? puzzle.letter + v : v).slice(0, 24) }));
  const send = (h: Heading) => {
    const v = text[h]?.trim();
    if (v && !disabled) onMove({ kind: 'word', heading: h, text: v });
  };
  const press = (k: string) => {
    if (disabled || state.right[at]) return;
    const v = text[at] ?? '';
    put(at, k === 'back' ? v.slice(0, -1) : k === 'space' ? (v && !v.endsWith(' ') ? `${v} ` : v) : v + k);
  };
  return (
    <div className="pz pl is-solo">
      <p className="pl__letter">
        <small>
          האות · {have}/{puzzle.goal} מילים
        </small>
        <b>{puzzle.letter}</b>
      </p>
      <ul className="pl__rows">
        {HEADINGS.map((h) => {
          const right = state.right[h.id], v = right ?? text[h.id] ?? '', refused = !right && state.no[h.id] !== undefined && state.no[h.id] === v.trim();
          return (
            <li key={h.id} className={`${at === h.id && !device && !right ? 'is-on' : ''} ${right ? 'is-right' : refused ? 'is-bad' : ''}`}>
              <label htmlFor={`pl-${h.id}`}>{h.name}</label>
              {right ? (
                <span className="pl__ok">✓ {right}</span>
              ) : device ? (
                <input id={`pl-${h.id}`} value={v} disabled={disabled} lang="he" onChange={(e) => put(h.id, typedAs(e.target.value, 'he'))} onBlur={() => send(h.id)} onKeyDown={(e) => e.key === 'Enter' && send(h.id)} placeholder={`${puzzle.letter}…`} autoComplete="off" autoCorrect="off" enterKeyHint="done" />
              ) : (
                <button id={`pl-${h.id}`} disabled={disabled} onClick={() => (send(at), setAt(h.id))}>
                  {v || <i>{puzzle.letter}…</i>}
                  {refused && <small>{fits(v, puzzle.letter) ? 'לא במאגר' : `לא באות ${puzzle.letter}`}</small>}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {!solved && !device && (
        <>
          <div className="cw__keys" dir="ltr">
            {KEYS.map((row, r) => (
              <div key={r} className="cw__row">
                {row.map((k) => (
                  <button key={k} className={`cw__key ${k === 'back' ? 'is-wide' : ''}`} onClick={() => press(k)} aria-label={k === 'back' ? 'מחיקה' : k}>
                    {k === 'back' ? '⌫' : k}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="pl__foot">
            <button className="k-btn k-btn--primary" disabled={disabled || !text[at]?.trim()} onClick={() => send(at)}>
              לבדוק
            </button>
            <button className="k-btn k-btn--secondary" onClick={() => press('space')}>
              רווח
            </button>
            <button className="k-btn k-btn--secondary" onClick={() => setAt(nextOpen(at))}>
              הבא ↓
            </button>
          </div>
        </>
      )}
      <GameTools undo={false} controls={controls} />
    </div>
  );
}
