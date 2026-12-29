import { FRAMES, MASTERY, noMastery } from '@krazy/economy';
import { frameHue, setFrame, useFrame } from '../app/frames';
import { useWallet } from '../app/wallet';
import '../styles/season.css';

/** On a game's own screen: its badge, the way to the next one, and its frame. */
export function MasteryStrip({ game }: { game: string }) {
  const m = useWallet().mastery.get(game) ?? noMastery;
  const frame = useFrame(game, m);
  const can = m.step !== null && FRAMES.includes(m.step.id), from = m.step?.at ?? 0;
  return (
    <section className="mst" aria-label="תג שליטה" style={{ '--hue': frameHue(game) } as React.CSSProperties}>
      <ol>
        {MASTERY.map((s, i) => (
          <li key={s.id} className={i < m.rank ? 'is-on' : ''} aria-label={`${s.name}${i < m.rank ? ', הושג' : ''}`}>
            {s.icon}
          </li>
        ))}
      </ol>
      <span>
        <b>{m.step ? `תג ${m.step.name}` : 'עוד אין תג'}</b>
        {m.next ? (
          <>
            <i>
              <i style={{ transform: `scaleX(${(m.points - from) / (m.next.at - from)})` }} />
            </i>
            <small>
              עוד {m.next.at - m.points} ⭐ ל{m.next.name}
              {FRAMES.includes(m.next.id) && ' ולמסגרת'}
            </small>
          </>
        ) : (
          <small>הגעת לפסגה של המשחק הזה</small>
        )}
      </span>
      {can && (
        <button aria-pressed={frame !== null} onClick={() => setFrame(game, frame === null)}>
          🖼️ מסגרת{frame ? ' ✓' : ''}
        </button>
      )}
    </section>
  );
}
/** The badge alone, for a tile. */
export function MasteryMark({ game }: { game: string }) {
  const m = useWallet().mastery.get(game);
  return m?.step ? <i className="mst-mark" aria-label={`תג ${m.step.name}`}>{m.step.icon}</i> : null;
}
