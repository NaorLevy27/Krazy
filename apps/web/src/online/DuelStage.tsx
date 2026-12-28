import type { AnyGameModule } from '@krazy/game-sdk';
import { formatClock } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DIFFICULTY_LABEL } from '../app/labels';
import { gx } from '../app/settings';
import { sayError } from './account';
import { challenge, duelPath, type DuelView } from './duel';

/** Before the race: waiting for the friend, then the count to the start. The rules are here to read. */
export function DuelLobby({ view, game }: { view: DuelView; game: AnyGameModule }) {
  const navigate = useNavigate();
  const d = view.duel;
  const out = () => navigate('/friends', { replace: true });
  if (view.failed && !d) return <Notice title="הדו־קרב לא נטען" text="כדאי לבדוק את החיבור לאינטרנט, או להזמין מחדש." onOut={out} />;
  if (!d || !view.boardReady) return <Notice title="מכינים את הלוח…" />;
  if (d.status === 'declined') return <Notice title="הפעם לא" text={`ל${d.rival.name} לא מתאים עכשיו. אפשר להזמין שוב אחר כך.`} onOut={out} />;
  if (d.status === 'cancelled') return <Notice title="ההזמנה בוטלה" text="אפשר להזמין שוב ממסך החברים." onOut={out} />;
  const secs = view.startsIn === null ? null : Math.ceil(view.startsIn / 1000);
  return (
    <div className="duel-lobby" role="status">
      <p className="duel-lobby__vs">
        <b>אני</b> <span aria-hidden="true">⚔️</span> <b>{d.rival.name}</b>
      </p>
      {secs === null ? (
        <>
          <h2>{d.mine ? `מחכים ל${d.rival.name}…` : 'מתחילים עוד רגע…'}</h2>
          <p>ההזמנה נשלחה. המירוץ יתחיל אצל שניכם באותו רגע.</p>
        </>
      ) : (
        <>
          <h2 className="duel-lobby__count" key={secs}>
            {secs}
          </h2>
          <p>אותו לוח בדיוק. מי שפותר ראשון מנצח.</p>
        </>
      )}
      <ul className="duel-lobby__rules">
        {game.meta.howTo.slice(0, 3).map((line) => (
          <li key={line}>{gx(line)}</li>
        ))}
        <li>בדו־קרב אין רמזים.</li>
      </ul>
      {secs === null && (
        <button className="k-btn k-btn--secondary" onClick={() => void view.cancel().then(out, out)}>
          לבטל את ההזמנה
        </button>
      )}
    </div>
  );
}

function Notice({ title, text, onOut }: { title: string; text?: string; onOut?(): void }) {
  return (
    <div className="duel-lobby" role="status">
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {onOut && (
        <button className="k-btn k-btn--primary" onClick={onOut}>
          לחברים
        </button>
      )}
    </div>
  );
}

/** Both players' progress, above the board. */
export function DuelBar({ view, mine }: { view: DuelView; mine: number }) {
  const d = view.duel;
  if (!d) return null;
  const rival = d.players[d.rival.id];
  const theirs = rival?.progress ?? 0;
  const row = (name: string, p: number, cls: string, note: string) => (
    <div className={`duel-bar__row ${cls}`} role="progressbar" aria-label={name} aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100}>
      <span className="duel-bar__name">{name}</span>
      <span className="duel-bar__track">
        <span style={{ width: `${Math.round(Math.min(1, p) * 100)}%` }} />
      </span>
      <span className="duel-bar__note">{note}</span>
    </div>
  );
  const word = rival?.gaveUp ? 'פרישה' : rival?.finishedAt ? (rival.solved ? 'סיום ✓' : 'לא נפתר') : `${Math.round(theirs * 100)}%`;
  return (
    <div className="duel-bar">
      {row('אני', mine, 'is-me', `${Math.round(mine * 100)}%`)}
      {row(d.rival.name, theirs, 'is-rival', word)}
    </div>
  );
}

/** Who won, over the finished board. */
export function DuelResult({ view, game, onClose }: { view: DuelView; game: AnyGameModule; onClose(): void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const d = view.duel;
  if (!d) return null;
  const mine = d.players[view.me], theirs = d.players[d.rival.id];
  const decided = d.status === 'done';
  const won = decided && d.winner === view.me;
  const title = !decided ? 'סיימת! מחכים לתוצאה…' : won ? 'ניצחת! 🏆' : d.winner ? `הפעם הניצחון של ${d.rival.name}` : 'תיקו!';
  const line = (p?: typeof mine) => (!p ? '' : p.gaveUp ? 'פרישה' : !p.finishedAt ? `באמצע, ${Math.round(p.progress * 100)}%` : p.solved ? (p.score !== null ? `${p.score} נק׳ · ${formatClock(p.timeMs ?? 0)}` : formatClock(p.timeMs ?? 0)) : p.score !== null ? `${p.score} נק׳` : 'לא נפתר');
  const again = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await challenge(d.rival.id, d.gameId, d.difficulty);
      navigate(duelPath(next), { replace: true });
    } catch (e) {
      setError(sayError(e));
      setBusy(false);
    }
  };
  return (
    <div className={`duel-end ${won ? 'is-won' : ''}`} role="dialog" aria-label="תוצאת הדו־קרב">
      <div className="duel-end__card">
        <h2>{title}</h2>
        <p className="duel-end__game">
          {game.meta.name} · {DIFFICULTY_LABEL[d.difficulty]}
        </p>
        <dl>
          <dt>אני</dt>
          <dd>{line(mine)}</dd>
          <dt>{d.rival.name}</dt>
          <dd>{line(theirs)}</dd>
        </dl>
        {error && <p className="duel-end__error">{error}</p>}
        <button className="k-btn k-btn--primary" disabled={!decided || busy} onClick={() => void again()}>
          {busy ? 'שולחים הזמנה…' : 'סיבוב נוסף'}
        </button>
        <button className="k-btn k-btn--secondary" onClick={() => navigate('/friends', { replace: true })}>
          לחברים
        </button>
        <button className="duel-end__look" onClick={onClose}>
          להסתכל על הלוח
        </button>
      </div>
    </div>
  );
}
