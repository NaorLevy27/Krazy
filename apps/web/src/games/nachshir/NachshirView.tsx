import { cluesOf, cluesShown, decadeWord, MAX_GUESSES, searchSongs, songById, type NachshirMove, type NachshirPuzzle, type NachshirState } from '@krazy/game-nachshir';
import { useMemo, useState } from 'react';
import type { GameViewProps } from '../../app/views';
import { typedAs } from '../shared/layout';
import { GameTools } from '../shared/GameTools';
import '../geo/geo.css';
import './nachshir.css';

export function NachshirView({ puzzle, state, onMove, disabled, controls }: GameViewProps<NachshirPuzzle, NachshirState, NachshirMove>) {
  const song = songById.get(puzzle.answer)!;
  const clues = cluesOf(song);
  const shown = cluesShown(puzzle, state);
  const en = puzzle.lang === 'en';
  const over = disabled;
  const won = state.guesses.includes(puzzle.answer);

  const [text, setText] = useState('');
  const guessed = state.guesses.filter(Boolean);
  const matches = useMemo(() => searchSongs(puzzle.lang, text, guessed), [puzzle.lang, text, guessed.join()]);
  const pick = (id: string) => {
    onMove({ kind: 'guess', id });
    setText('');
  };

  const listen = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${song.title} ${song.artist}`)}`;

  return (
    <div className="pz ns">
      <ol className="ns__clues" aria-label="רמזים">
        {clues.map((c, i) => {
          const open = i < shown;
          return (
            <li key={i} className={`ns__clue ${open ? 'is-open' : ''} ${c.big ? 'is-big' : ''} ${i === shown - 1 && i > 0 && !over ? 'is-new' : ''}`}>
              <span className="ns__label">{open ? c.label : `רמז ${i + 1}`}</span>
              {open ? (
                <span className="ns__text" dir={en && (c.big || i === 4) ? 'ltr' : 'rtl'}>
                  {c.text}
                </span>
              ) : (
                <span className="ns__lock" aria-hidden="true">
                  🔒
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {over && (
        <div className={`ns__answer ${won ? 'is-won' : ''}`} role="status">
          <span className="ns__answer-tag">{won ? 'ניחשת!' : 'השיר היה'}</span>
          <b dir={en ? 'ltr' : undefined}>{song.title}</b>
          <span dir={en ? 'ltr' : undefined}>{song.artist}</span>
          <small>{[decadeWord(song), song.style].filter(Boolean).join(' · ')}</small>
          <a className="ns__listen" href={listen} target="_blank" rel="noreferrer">
            ▶ להאזנה
          </a>
        </div>
      )}

      <ol className="ns__rows" aria-label="ניחושים">
        {Array.from({ length: MAX_GUESSES }, (_, i) => {
          const g = state.guesses[i];
          if (g === undefined) return <li key={i} className="ns__row is-empty" />;
          if (g === '') return <li key={i} className="ns__row is-skip">דילוג</li>;
          const s = songById.get(g)!;
          const right = g === puzzle.answer;
          return (
            <li key={i} className={`ns__row ${right ? 'is-right' : 'is-wrong'}`}>
              <span className="ns__mark" aria-label={right ? 'נכון' : 'לא נכון'}>
                {right ? '✓' : '✗'}
              </span>
              <span className="ns__guess" dir={en ? 'ltr' : undefined}>
                {s.title} <small>{s.artist}</small>
              </span>
            </li>
          );
        })}
      </ol>

      {!over && (
        <div className="ns__input">
          <div className="geo-in">
            {matches.length > 0 && (
              <ul className="geo-in__list" role="listbox">
                {matches.map((s) => (
                  <li key={s.id}>
                    <button role="option" onClick={() => pick(s.id)} dir={en ? 'ltr' : undefined}>
                      {s.title} <small className="ns__by">· {s.artist}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <input
              className="geo-in__field"
              value={text}
              onChange={(e) => setText(typedAs(e.target.value, en ? 'en' : 'he'))}
              lang={en ? 'en' : 'he'}
              onKeyDown={(e) => e.key === 'Enter' && matches[0] && pick(matches[0].id)}
              placeholder={en ? 'Song or artist…' : 'שם השיר או הזמר…'}
              enterKeyHint="go"
              autoComplete="off"
              dir={en ? 'ltr' : 'rtl'}
            />
          </div>
          <button className="k-btn k-btn--ghost ns__skip" onClick={() => onMove({ kind: 'skip' })}>
            דילוג
          </button>
        </div>
      )}

      <GameTools undo={false} controls={controls} />
    </div>
  );
}
