import { closeness, MAX_MISTAKES, outOfTries, type ConnectionsMove, type ConnectionsPuzzle, type ConnectionsState } from '@krazy/game-connections';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import './connections.css';

export function ConnectionsView({ puzzle, state, onMove, disabled, controls }: GameViewProps<ConnectionsPuzzle, ConnectionsState, ConnectionsMove>) {
  const [order, setOrder] = useState<readonly string[]>(puzzle.words);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const timer = useRef<number>();

  const over = outOfTries(puzzle, state);
  // When the game is lost, every group is laid out.
  const shown = over ? [...state.solved, ...puzzle.groups.map((_, i) => i).filter((i) => !state.solved.includes(i))] : state.solved;
  const solvedWords = useMemo(() => new Set(shown.flatMap((i) => puzzle.groups[i]!.words)), [shown, puzzle]);
  const open = order.filter((w) => !solvedWords.has(w));

  useEffect(() => setPicked((p) => p.filter((w) => !solvedWords.has(w))), [solvedWords]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const say = (text: string) => {
    setToast(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 2200);
  };

  const toggle = (w: string) => {
    if (disabled) return;
    if (picked.length === 4 && !picked.includes(w)) return say('בוחרים רק ארבע. נגיעה במילה מסומנת מבטלת אותה');
    setPicked((p) => (p.includes(w) ? p.filter((x) => x !== w) : p.length < 4 ? [...p, w] : p));
  };

  const submit = () => {
    if (picked.length !== 4) return;
    if (state.guesses.some((g) => g.length === 4 && g.every((w) => picked.includes(w)))) return say('כבר ניסית את זה');
    const right = puzzle.groups.some((g) => g.words.every((w) => picked.includes(w)));
    if (!right) {
      setShake(true);
      window.setTimeout(() => setShake(false), 450);
      const near = closeness(puzzle, picked);
      say(near === 3 ? 'כמעט! מילה אחת לא שייכת' : near === 2 ? 'רק שתיים מהן באותה קבוצה' : 'ארבע מילים מארבע קבוצות שונות');
    }
    onMove({ kind: 'guess', words: picked });
  };

  const shuffle = () => {
    const next = [...order];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j]!, next[i]!];
    }
    setOrder(next);
  };

  return (
    <div className="pz cn">
      <div className="cn__board">
        {shown.map((i) => {
          const g = puzzle.groups[i]!;
          return (
            <div key={g.name} className={`cn__group tier-${g.tier}`}>
              <strong>{g.name}</strong>
              <span>{g.words.join(' · ')}</span>
            </div>
          );
        })}
        <div className={`cn__grid ${shake ? 'is-shake' : ''}`}>
          {open.map((w) => (
            <button
              key={w}
              className={`cn__tile ${picked.includes(w) ? 'is-on' : ''} ${w.length > 6 ? 'is-long' : ''}`}
              aria-pressed={picked.includes(w)}
              onClick={() => toggle(w)}
              disabled={disabled}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      {!puzzle.endless && <div className="cn__lives" aria-label={`נשארו ${MAX_MISTAKES - state.mistakes} טעויות`}>
        טעויות שנשארו
        {Array.from({ length: MAX_MISTAKES }, (_, k) => (
          <i key={k} className={k < MAX_MISTAKES - state.mistakes ? 'is-on' : ''} />
        ))}
      </div>}

      {!disabled && (
        <div className="cn__actions">
          <button className="k-btn k-btn--secondary" onClick={shuffle}>
            ערבוב
          </button>
          <button className="k-btn k-btn--secondary" onClick={() => setPicked([])} disabled={!picked.length}>
            ניקוי
          </button>
          <button className="k-btn k-btn--primary" onClick={submit} disabled={picked.length !== 4}>
            שליחה
          </button>
        </div>
      )}

      <div role="status" aria-live="polite">{toast && <div className="cn__toast">{toast}</div>}</div>
      <GameTools undo={false} controls={controls} />
    </div>
  );
}
