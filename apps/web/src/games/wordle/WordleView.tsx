import { keyboardMarks, type Mark, type WordleMove, type WordlePuzzle, type WordleState } from '@krazy/game-wordle';
import { keyRows, keyValue } from '../shared/hebrewKeys';
import { NativeKeys, useDeviceKeyboard } from '../shared/NativeKeys';
import { displayLetter, normalize } from '@krazy/lexicon';
import { IconBulb } from '@krazy/ui';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { GameViewProps } from '../../app/views';
import './wordle.css';

const LENGTH = 5;

/** The standard Israeli layout, final letters included. */
const ROWS = keyRows(true);

const PRAISE = ['גאוני', 'מדהים', 'מצוין', 'יפה מאוד', 'יש!', 'בדיוק בזמן'];

export function WordleView({ puzzle, state, onMove, disabled, solved: finished, controls }: GameViewProps<WordlePuzzle, WordleState, WordleMove>) {
  const [toast, setToast] = useState<string | null>(null);
  const seenGuesses = useRef(state.guesses.length);
  const [revealRow, setRevealRow] = useState(-1);
  // "finished" is true for any ending; a win is the answer among the guesses.
  const solved = finished && state.marks.some((row) => row.every((m) => m === 'correct'));
  const lost = !solved && state.guesses.length >= puzzle.maxGuesses;

  // Flip only rows submitted in this session, never rows restored from storage.
  useEffect(() => {
    if (state.guesses.length > seenGuesses.current) setRevealRow(state.guesses.length - 1);
    seenGuesses.current = state.guesses.length;
  }, [state.guesses.length]);

  useEffect(() => {
    if (!state.error) return setToast(null);
    setToast(state.error === 'short' ? 'חסרות אותיות' : 'המילה לא ברשימה. עוד ״אישור״ ונקבל אותה');
    const t = window.setTimeout(() => setToast(null), state.error === 'short' ? 1500 : 3000);
    return () => window.clearTimeout(t);
  }, [state.errorSeq, state.error]);

  useEffect(() => {
    if (!solved && !lost) return;
    const delay = revealRow >= 0 ? 1700 : 0;
    const t = window.setTimeout(() => setToast(solved ? PRAISE[state.guesses.length - 1] ?? 'יש!' : 'הפעם לא'), solved ? delay : delay + 1500);
    return () => window.clearTimeout(t);
  }, [solved, lost, puzzle.answer, state.guesses.length, revealRow]);

  const press = (key: string) => {
    if (disabled) return;
    if (key === 'back') onMove({ kind: 'back' });
    else if (key === 'enter') onMove({ kind: 'submit' });
    else onMove({ kind: 'type', letter: key });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey) return;
      if (e.key === 'Backspace') press('back');
      else if (e.key === 'Enter') press('enter');
      else if (/^[א-ת]$/.test(e.key)) press(normalize(e.key));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const device = useDeviceKeyboard();
  const keys = keyboardMarks(state);
  const activeRow = state.guesses.length;

  return (
    <div className="wdl">
      <div className="wdl-stage">
        {toast && (
          <div className={`wdl-toast ${solved ? 'is-win' : ''}`} role="status">
            {toast}
          </div>
        )}
        <div className="wdl-board" role="grid" aria-label="לוח וורדל">
          {Array.from({ length: puzzle.maxGuesses }, (_, row) => {
            const guess = state.guesses[row];
            const marks = state.marks[row];
            const isActive = row === activeRow && !solved && !lost;
            const letters = guess ?? (isActive ? state.current : '');
            return (
              <div
                key={isActive ? `active-${state.errorSeq}` : row}
                className={`wdl-row ${isActive && state.error ? 'is-shake' : ''} ${solved && row === activeRow - 1 && revealRow === row ? 'is-win' : ''}`}
                role="row"
              >
                {Array.from({ length: LENGTH }, (_, i) => {
                  const ch = letters[i];
                  const mark = marks?.[i];
                  const hinted = isActive && !ch && state.revealed.includes(i);
                  return (
                    <Tile
                      key={i}
                      letter={ch ? displayLetter(ch, i === LENGTH - 1) : hinted ? displayLetter(puzzle.answer[i]!, i === LENGTH - 1) : ''}
                      mark={mark}
                      hinted={hinted}
                      filled={Boolean(ch)}
                      reveal={revealRow === row}
                      index={i}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
        {lost && (
          // Out of guesses: the answer turns over under the board before anything else happens.
          <div className={`wdl-answer ${revealRow >= 0 ? 'is-late' : ''}`} aria-label={`המילה הייתה ${displayWordFor(puzzle.answer)}`}>
            <span className="wdl-answer__label">המילה הייתה</span>
            <div className="wdl-row" role="row">
              {[...puzzle.answer].map((ch, i) => (
                <Tile key={i} letter={displayLetter(ch, i === LENGTH - 1)} mark="correct" hinted={false} filled reveal index={i} />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="wdl-bar">
        <span className="wdl-count">
          ניסיון {Math.min(activeRow + 1, puzzle.maxGuesses)} מתוך {puzzle.maxGuesses}
        </span>
        <button className="wdl-hint" onClick={controls.hint} disabled={!controls.canHint}>
          <IconBulb size={18} />
          רמז
        </button>
      </div>

      {device ? (
        !solved && !lost && <NativeKeys enterLabel="אישור" enterDisabled={disabled} />
      ) : (
      <div className="wdl-keys" dir="ltr">
        {ROWS.map((row, r) => (
          <div className="wdl-keyrow" key={r}>
            {row.map((key) => {
              const mark = keys.get(keyValue(key));
              const wide = key === 'back' || key === 'enter';
              return (
                <button
                  key={key}
                  className={`wdl-key ${wide ? 'is-wide' : ''} ${mark ? `is-${mark}` : ''}`}
                  onClick={() => press(keyValue(key))}
                  disabled={disabled}
                  aria-label={key === 'back' ? 'מחיקה' : key === 'enter' ? 'אישור' : `${key}${mark ? `, ${MARK_NAME[mark]}` : ''}`}
                >
                  {key === 'back' ? <BackIcon /> : key === 'enter' ? 'אישור' : key}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      )}
    </div>
  );
}

function displayWordFor(answer: string): string {
  return [...answer].map((ch, i) => displayLetter(ch, i === answer.length - 1)).join('');
}

const MARK_NAME: Record<Mark, string> = { correct: 'במקום הנכון', present: 'במילה, במקום אחר', absent: 'לא במילה' };

interface TileProps {
  letter: string;
  mark?: Mark;
  hinted: boolean;
  filled: boolean;
  reveal: boolean;
  index: number;
}

function Tile({ letter, mark, hinted, filled, reveal, index }: TileProps) {
  const cls = ['wdl-tile', filled && !mark ? 'is-filled' : '', mark ? `is-${mark}` : '', hinted ? 'is-hinted' : '', reveal && mark ? 'is-reveal' : '']
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cls} style={{ '--i': index } as CSSProperties} role="gridcell" aria-label={`${letter || 'ריק'}${mark ? `, ${MARK_NAME[mark]}` : hinted ? ', מרמז' : ''}`}>
      <span aria-hidden="true">{letter}</span>
    </div>
  );
}

function BackIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 5h10a2 2 0 012 2v10a2 2 0 01-2 2H9l-6-7 6-7z" />
      <path d="M12.5 9.5l5 5M17.5 9.5l-5 5" />
    </svg>
  );
}
