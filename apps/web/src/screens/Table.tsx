import { COINS_PER_STAR } from '@krazy/economy';
import { Coins } from '../components/Coin';
import { Buddy } from '../arcade/Buddy';
import { IconBack } from '@krazy/ui';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { sfx } from '../app/sound';
import { HangmanTable } from '../games/tables/HangmanTable';
import { PairsTable } from '../games/tables/PairsTable';
import { PlacesTable } from '../games/tables/PlacesTable';
import { answerDuel, outcomeOf, RING_MS } from '../online/duel';
import { useCountdown, Versus, NoRing } from '../online/DuelStage';
import { refreshSocial, sayError } from '../online/account';
import { iso } from '../online/names';
import { inviteToTable, tableOf, useTable, type Board, type TableDuel } from '../online/table';
import '../styles/tables.css';

/** A table for two: the wait, the game, and who won. */
export function Table() {
  const { id = '' } = useParams();
  return <Room key={id} id={id} />;
}

function Room({ id }: { id: string }) {
  const navigate = useNavigate();
  const { d, me, failed, now, move } = useTable(id);
  const out = () => navigate('/together', { replace: true });
  const over = d?.status === 'done';
  const [card, setCard] = useState(true);
  const rang = useRef(false);
  useEffect(() => {
    if (!over) return;
    void refreshSocial().catch(() => undefined);
    if (d?.winner === me && !rang.current) sfx.win();
    rang.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  if (!d)
    return (
      <div className="duel-lobby" role="status">
        <h2>{failed ? 'השולחן לא נטען' : 'מכינים את השולחן…'}</h2>
        {failed && (
          <button className="k-btn k-btn--primary" onClick={out}>
            חזרה
          </button>
        )}
      </div>
    );
  if (d.status !== 'playing' && !over) return <Lobby d={d} onOut={out} />;

  const game = tableOf(d)!;
  const rival = iso(d.rival.name);
  const startsIn = d.status === 'playing' && d.startAt ? new Date(d.startAt).getTime() - now : 0;
  const live = d.status === 'playing' && startsIn <= 0;
  const t = d.table as Board;
  const left = Math.max(0, Math.ceil((t.until - now) / 1000));
  const score = (who: string): number | null => (t.kind === 'pairs' ? Object.values(t.owners).filter((o) => o === who).length / 2 : t.kind === 'places' ? (t.totals[who] ?? 0) : null);
  const leave = async () => {
    if (over) return out();
    if (!window.confirm('לצאת מהמשחק? זה ייחשב כפרישה.')) return;
    await move({ quit: true }).catch(() => undefined);
    out();
  };
  return (
    <div className="page tb">
      <header className="playbar">
        <span className="playbar__start">
          <button className="icon-btn" onClick={() => void leave()} aria-label="יציאה">
            <IconBack />
          </button>
          <Buddy mistakes={t.kind === 'hangman' ? (t.misses ?? 0) : 0} progress={(score(me) ?? 0) / 12} hinted={false} won={over ? d.winner === me : null} />
        </span>
        <div className="playbar__title">
          <span className="playbar__name">{game.name}</span>
          <span className="playbar__level">מול {rival}</span>
        </div>
        <div className="playbar__end">
          <span className={`playbar__clock ${live && left <= 10 ? 'is-low' : ''}`} aria-label="זמן שנשאר">
            {live && t.kind !== undefined ? `0:${String(left).padStart(2, '0')}`.replace(/^0:(\d{3,}|[6-9]\d)$/, () => `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`) : ''}
          </span>
        </div>
      </header>
      {score(me) !== null && (
        <p className="tb__score">
          <span className="is-mine">
            אני <b>{score(me)}</b>
          </span>
          <span className="is-theirs">
            <b>{score(d.rival.id)}</b> {rival}
          </span>
        </p>
      )}
      <div className="tb__board">
        {t.kind === 'pairs' ? (
          <PairsTable t={t} me={me} rival={rival} live={live} onMove={move} />
        ) : t.kind === 'places' ? (
          <PlacesTable t={t} me={me} them={d.rival.id} rival={rival} live={live} left={left} onMove={move} />
        ) : (
          <HangmanTable t={t} me={me} rival={rival} live={live} onMove={move} />
        )}
      </div>
      {startsIn > 0 && (
        <div className="tb__count" role="status">
          <b>{Math.ceil(startsIn / 1000)}</b>
          <p>{game.how}</p>
        </div>
      )}
      {over && !card && (
        <button className="k-btn k-btn--primary tb__back" onClick={() => setCard(true)}>
          לתוצאה
        </button>
      )}
      {over && card && <Result d={d} me={me} mine={score(me)} theirs={score(d.rival.id)} onLook={() => setCard(false)} onOut={out} />}
    </div>
  );
}

function Lobby({ d, onOut }: { d: TableDuel; onOut(): void }) {
  const game = tableOf(d)!;
  const rival = iso(d.rival.name);
  const left = useCountdown(d.status === 'invited' ? new Date(d.acceptedAt ?? d.createdAt).getTime() + RING_MS : null);
  const closed = d.status !== 'invited';
  return (
    <div className="duel-lobby" role="status">
      <p className="duel-lobby__format">
        {game.icon} {game.name}
      </p>
      <Versus rival={d.rival} away={!d.players[d.rival.id]?.here} />
      <h2>{d.status === 'declined' ? 'הפעם לא' : closed ? 'ההזמנה נסגרה' : d.acceptedAt ? `${rival} בדרך לשולחן` : `מצלצלים ל${rival}…`}</h2>
      <p>{closed ? 'אפשר להזמין שוב אחר כך.' : game.how}</p>
      {!closed && (
        <p className="duel-lobby__ring" aria-hidden="true">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </p>
      )}
      {!closed && !d.acceptedAt && d.mine && <NoRing d={d} />}
      <button className="k-btn k-btn--secondary" onClick={() => void (closed ? Promise.resolve() : answerDuel(d.id, false)).then(onOut, onOut)}>
        {closed ? 'חזרה' : 'לבטל'}
      </button>
    </div>
  );
}

function Result({ d, me, mine, theirs, onLook, onOut }: { d: TableDuel; me: string; mine: number | null; theirs: number | null; onLook(): void; onOut(): void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const o = outcomeOf(d, me);
  const game = tableOf(d)!, rival = iso(d.rival.name);
  const left = d.players[d.rival.id]?.gaveUp;
  const again = () => {
    setBusy(true);
    void inviteToTable(d.rival.id, game.kind, d.difficulty).then(
      (n) => navigate(`/table/${n.id}`, { replace: true }),
      (e: unknown) => (setError(sayError(e)), setBusy(false)),
    );
  };
  return (
    <div className={`duel-end ${o.mine === 'won' ? 'is-won' : ''}`} role="dialog" aria-label="תוצאת המשחק">
      <div className="duel-end__card">
        <button className="duel-end__x" aria-label="יציאה" onClick={onOut}>
          ✕
        </button>
        <Versus rival={d.rival} cheer={o.mine === 'won' ? 'me' : o.mine === 'lost' ? 'rival' : null} />
        <h2>{o.mine === 'won' ? 'ניצחת! 🏆' : o.mine === 'lost' ? 'הפסדת הפעם' : 'תיקו!'}</h2>
        {left ? <p>פרישה של {rival} באמצע, והניצחון שלך.</p> : mine !== null && <p className="tb__final">אני {mine} · {rival} {theirs}</p>}
        <p className="duel-end__stars">
          <b>
            <Coins n={o.stars * COINS_PER_STAR} sign="+" /> לך
          </b>
          {o.mine === 'won' && <small> (כפול, על הניצחון)</small>}
        </p>
        {error && <p className="fr-error">{error}</p>}
        <button className="k-btn k-btn--primary" disabled={busy} onClick={again}>
          {busy ? 'רגע…' : o.mine === 'lost' ? 'נקמה! 🔥' : 'עוד משחק'}
        </button>
        <button className="duel-end__look" onClick={onLook}>
          להסתכל על הלוח
        </button>
      </div>
    </div>
  );
}
