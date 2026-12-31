import { isHebrew, keyOf } from '../shared/keys';
import { LETTERS, normalize } from '@krazy/lexicon';
import { useEffect } from 'react';

const ROWS = [LETTERS.slice(0, 8), LETTERS.slice(8, 15), LETTERS.slice(15)];

/** The word as lines and open letters. `open` holds regular forms; a hidden letter is an underscore in `word`, or not in `open`. */
export function HiddenWord({ word, open, over = false }: { word: string; open: ReadonlySet<string>; over?: boolean }) {
  return (
    <div className={`hg__word ${[...word].length > 12 ? 'is-long' : ''}`} dir="rtl" aria-label="המילה">
      {word.split(' ').map((part, w) => (
        <span key={w} className="hg__part">
          {[...part].map((ch, i) => {
            if (!LETTERS.includes(normalize(ch)) && ch !== '_') return <i key={i}>{ch}</i>;
            const shown = ch !== '_' && open.has(normalize(ch));
            return (
              <b key={i} className={shown ? 'is-open' : over ? 'is-missed' : ''} aria-label={shown || over ? ch : 'אות נסתרת'}>
                {shown || (over && ch !== '_') ? ch : ''}
              </b>
            );
          })}
        </span>
      ))}
    </div>
  );
}

/** The 22 letters in order, each good for one try. A real keyboard works too. */
export function LetterBoard({ hit, miss, disabled, onPick }: { hit: ReadonlySet<string>; miss: ReadonlySet<string>; disabled: boolean; onPick(letter: string): void }) {
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      const k = keyOf(e);
      if (isHebrew(k)) onPick(normalize(k));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, onPick]);
  return (
    <div className="hg__keys">
      {ROWS.map((row) => (
        <div key={row} className="hg__row">
          {[...row].map((l) => (
            <button key={l} className={`cw__key ${hit.has(l) ? 'is-hit' : miss.has(l) ? 'is-miss' : ''}`} disabled={disabled || hit.has(l) || miss.has(l)} onClick={() => onPick(l)} aria-label={`${l}${hit.has(l) ? ', במילה' : miss.has(l) ? ', לא במילה' : ''}`}>
              {l}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
