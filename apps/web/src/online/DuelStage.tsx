import type { AnyGameModule } from '@krazy/game-sdk';
import { formatClock } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DIFFICULTY_LABEL } from '../app/labels';
import { gx } from '../app/settings';
import { useAvatar } from '../app/avatar';
import { ROUND_MAX, SOLVE, SPEED, countsAnswers, prize } from './score';
import { refreshSocial, sayError, useOnline, type DuelPlayer } from './account';
import { challenge, duelPath, EMOTES, outcomeOf, type DuelView } from './duel';
import { Face } from './faces';

/** Before the race: waiting for the friend, then the count to the start. The rules are here to read. */
export function DuelLobby({ view, game }: { view: DuelView; game: AnyGameModule }) {
  const navigate = useNavigate();
  const d = view.duel;
  const out = () => navigate('/friends', { replace: true });
  if (view.failed && !d) return <Notice title="הדו־קרב לא נטען" text="כדאי לבדוק את החיבור לאינטרנט, או להזמין מחדש." onOut={out} />;
  if (!d || !view.boardReady) return <Notice title="מכינים את הלוח…" />;
  if (d.status === 'declined') return <Notice title="הפעם לא" text={`ל${d.rival.name} לא מתאים עכשיו. אפשר להזמין שוב אחר כך.`} onOut={out} />;
  if (d.status === 'cancelled') return <Notice title="ההזמנה בוטלה" text="אפשר להזמין שוב ממסך החברים." onOut={out} />;
  const turns = d.mode === 'turns';
  const secs = view.startsIn === null ? null : Math.ceil(view.startsIn / 1000);
  return (
    <div className="duel-lobby" role="status">
      <Versus rival={d.rival} />
      {turns ? (
        <>
          <h2>{d.players[d.rival.id]?.finishedAt ? 'תורך!' : 'מתחילים?'}</h2>
          {d.players[d.rival.id]?.finishedAt ? (
            <p className="duel-lobby__target">
              {d.rival.name}: <b>{d.players[d.rival.id]!.score ?? 0}</b> נקודות. צריך לעקוף!
            </p>
          ) : (
            <p>התוצאה שלך תהיה הרף ש{d.rival.name} צריך לעקוף, תוך 3 ימים.</p>
          )}
          <button className="k-btn k-btn--primary duel-lobby__go" onClick={view.begin}>
            יאללה, לשחק
          </button>
        </>
      ) : secs === null ? (
        <>
          <h2>{d.mine ? `מחכים ל${d.rival.name}…` : 'מתחילים עוד רגע…'}</h2>
          <p>ההזמנה נשלחה. המירוץ יתחיל אצל שניכם באותו רגע.</p>
        </>
      ) : (
        <>
          <h2 className="duel-lobby__count" key={secs}>
            {secs}
          </h2>
          <p>אותם לוחות לשניכם. מי שצובר יותר נקודות מנצח.</p>
        </>
      )}
      <ul className="duel-lobby__rules">
        <li>
          <b>{view.total === 1 ? 'סיבוב אחד' : `${view.total} סיבובים`}. מי שצובר יותר נקודות מנצח.</b>
        </li>
        {countsAnswers(game.meta.id) ? (
          <li>בכל סיבוב: עד {SOLVE} נקודות על תשובות טובות, ועד {SPEED} על מהירות.</li>
        ) : (
          <li>
            פתרון שווה {SOLVE} נקודות, ועד {SPEED} נוספות על מהירות. לא הצליח? עד 50 על מה שכן, וממשיכים.
          </li>
        )}
        <li>
          🏆 למנצח כוכבים כפולים: עד {prize(ROUND_MAX * view.total, d.difficulty, 'won')} ★. לשני עד {prize(ROUND_MAX * view.total, d.difficulty, 'lost')} ★.
        </li>
        <li>בלי לבבות ובלי רמזים.{turns ? '' : ' מי שמסיים קודם משאיר לשני דקה אחת לסיים.'}</li>
        {game.meta.howTo
          .filter((line) => !/לבב|בלב|לב אחד|מורידה לב|מותר לטעות|פריסטייל/.test(line))
          .slice(0, 2)
          .map((line) => (
            <li key={line}>{gx(line)}</li>
          ))}
      </ul>
      {secs === null && !turns && (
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

/** The two of them face to face. */
function Versus({ rival, cheer }: { rival: { readonly name: string; readonly avatar?: unknown }; cheer?: 'me' | 'rival' | null }) {
  const me = useAvatar();
  return (
    <div className="versus">
      <span className={cheer === 'me' ? 'is-up' : ''}>
        <Face avatar={me} full cheer={cheer === 'me'} />
        <b>אני</b>
      </span>
      <i aria-hidden="true">VS</i>
      <span className={cheer === 'rival' ? 'is-up' : ''}>
        <Face avatar={rival.avatar} full cheer={cheer === 'rival'} />
        <b>{rival.name}</b>
      </span>
    </div>
  );
}

/** The other side's latest reaction, for a few seconds after it lands. Older ones stay quiet. */
function useIncoming(p?: DuelPlayer): string | null {
  const [shown, setShown] = useState<string | null>(null);
  const [first] = useState(p?.emoteAt ?? null);
  const at = p?.emoteAt ?? null, emote = p?.emote ?? null;
  useEffect(() => {
    if (!at || at === first) return;
    setShown(emote);
    const t = window.setTimeout(() => setShown(null), 3500);
    return () => window.clearTimeout(t);
  }, [at, emote, first]);
  return shown;
}

function Emotes({ onPick }: { onPick(e: string): void }) {
  const [sent, setSent] = useState<string | null>(null);
  return (
    <div className="emotes" role="group" aria-label="תגובה מהירה">
      {EMOTES.map((e) => (
        <button key={e} className={sent === e ? 'is-on' : ''} onClick={() => (setSent(e), onPick(e))} aria-label={`לשלוח ${e}`}>
          {e}
        </button>
      ))}
    </div>
  );
}

/** Both players' points, above the board, as they grow. */
export function DuelBar({ view }: { view: DuelView }) {
  const d = view.duel;
  const [picking, setPicking] = useState(false);
  const incoming = useIncoming(d?.players[d.rival.id]);
  if (!d) return null;
  const turns = d.mode === 'turns';
  const rival = d.players[d.rival.id];
  const mine = view.points, theirs = rival?.score ?? 0;
  const waiting = turns && !rival?.finishedAt;
  const row = (name: string, points: number, cls: string, note: string, leads: boolean) => (
    <div className={`duel-bar__row ${cls}`} role="group" aria-label={`${name}: ${note}`}>
      <span className="duel-bar__name">
        {leads && <span aria-hidden="true">👑 </span>}
        {name}
      </span>
      <span className="duel-bar__track">
        <span style={{ width: `${Math.round(Math.min(1, points / (ROUND_MAX * view.total)) * 100)}%` }} />
      </span>
      <span className="duel-bar__note">{note}</span>
    </div>
  );
  return (
    <div className="duel-bar">
      {row('אני', mine, 'is-me', String(mine), !waiting && mine > theirs)}
      {row(d.rival.name, theirs, 'is-rival', waiting ? 'בתור' : rival?.gaveUp ? 'פרישה' : String(theirs), !waiting && theirs > mine)}
      {view.left !== null && (
        <p className="duel-bar__last" role="status">
          {d.rival.name} כבר בסוף! נשארו לך {Math.ceil(view.left / 1000)} שניות
        </p>
      )}
      {incoming && (
        <span className="duel-bar__pop" role="status" aria-label={`${d.rival.name}: ${incoming}`}>
          {incoming}
        </span>
      )}
      {!turns && (
        <button className="duel-bar__emote" aria-label="לשלוח תגובה" aria-expanded={picking} onClick={() => setPicking(!picking)}>
          😜
        </button>
      )}
      {picking && <Emotes onPick={(e) => (view.emote(e), setPicking(false))} />}
    </div>
  );
}

/** Between rounds: what this one gave, and why. */
export function RoundCard({ view }: { view: DuelView }) {
  const r = view.rounds[view.rounds.length - 1];
  if (!r) return null;
  return (
    <div className="round-card" role="status">
      <span>
        סיבוב {view.rounds.length} מתוך {view.total}
      </span>
      <strong>+{r.base + r.speed} נקודות</strong>
      <small>{r.speed > 0 ? `${r.base} על ${r.solved ? 'הפתרון' : 'מה שהצלחת'} · ${r.speed} על מהירות` : r.solved ? `${r.base} על הפתרון` : `לא נפתר, ${r.base} על מה שהצלחת`}</small>
      <span>הסיבוב הבא מתחיל…</span>
    </div>
  );
}

/** Who won, by how much, and what it paid. */
export function DuelResult({ view, game, onClose }: { view: DuelView; game: AnyGameModule; onClose(): void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const d = view.duel;
  const { social } = useOnline();
  const incoming = useIncoming(d?.players[d.rival.id]);
  const decided = d?.status === 'done';
  // The score between the two, this match included, and the stars it paid.
  useEffect(() => {
    if (decided) void refreshSocial().catch(() => undefined);
  }, [decided]);
  if (!d) return null;
  const mine = d.players[view.me], theirs = d.players[d.rival.id];
  const turns = d.mode === 'turns';
  const o = outcomeOf(d, view.me);
  const tally = social?.friends.find((f) => f.id === d.rival.id);
  const my = decided ? (mine?.score ?? 0) : view.points, their = theirs?.score ?? 0;
  const title = !decided ? `${view.points} נקודות!` : o.mine === 'won' ? 'ניצחת! 🏆' : o.mine === 'lost' ? 'הפסדת הפעם' : 'תיקו!';
  const why = !decided
    ? turns
      ? `זה הרף. עכשיו התור של ${d.rival.name}, ונודיע לך מי ניצח.`
      : `${d.rival.name} עוד משחק, יש עד דקה לסיים.`
    : theirs?.gaveUp
      ? `${d.rival.name} באמצע ויתור, והניצחון שלך.`
      : mine?.gaveUp
        ? `יצאת באמצע, אז הניצחון של ${d.rival.name}.`
        : o.mine === 'draw'
          ? my
            ? 'אותן נקודות ואותו זמן בדיוק.'
            : 'אף אחד לא צבר נקודות.'
          : my === their
            ? 'אותן נקודות, והזמן הקצר הכריע.'
            : o.mine === 'won'
              ? `צברת ${my - their} נקודות יותר.`
              : `היו חסרות לך ${their - my} נקודות.`;
  const again = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await challenge(d.rival.id, d.gameId, d.difficulty, d.mode);
      navigate(duelPath(next), { replace: true });
    } catch (e) {
      setError(sayError(e));
      setBusy(false);
    }
  };
  const cell = (r?: { base: number; speed: number }) => (r ? r.base + r.speed : '–');
  return (
    <div className={`duel-end ${o.mine === 'won' && decided ? 'is-won' : ''}`} role="dialog" aria-label="תוצאת התחרות">
      <div className="duel-end__card">
        <Versus rival={d.rival} cheer={!decided ? null : o.mine === 'won' ? 'me' : o.mine === 'lost' ? 'rival' : null} />
        {incoming && <span className="duel-end__pop">{incoming}</span>}
        <h2>{title}</h2>
        <p>{why}</p>
        {decided && (
          <p className="duel-end__stars">
            <b>
              <bdi dir="ltr">+{o.stars} ★</bdi> לך
            </b>
            {o.mine === 'won' && o.stars > 0 && <small> (כפול, על הניצחון)</small>}
            <span>
              {d.rival.name}: <bdi dir="ltr">+{o.rivalStars} ★</bdi>
            </span>
          </p>
        )}
        <table className="duel-end__rounds">
          <caption>
            {game.meta.name} · {DIFFICULTY_LABEL[d.difficulty]}
          </caption>
          <thead>
            <tr>
              <td />
              <th scope="col">אני</th>
              <th scope="col">{d.rival.name}</th>
            </tr>
          </thead>
          <tbody>
            {view.total > 1 &&
              Array.from({ length: view.total }, (_, i) => (
                <tr key={i}>
                  <th scope="row">סיבוב {i + 1}</th>
                  <td>{cell(view.rounds[i])}</td>
                  <td>{cell(theirs?.rounds?.[i])}</td>
                </tr>
              ))}
            <tr className="is-total">
              <th scope="row">נקודות</th>
              <td>{my}</td>
              <td>{theirs?.finishedAt || !turns ? their : '?'}</td>
            </tr>
            <tr>
              <th scope="row">זמן</th>
              <td>{view.rounds.some((r) => r.ms) ? formatClock(view.rounds.reduce((n, r) => n + r.ms, 0)) : '–'}</td>
              <td>{theirs?.finishedAt && theirs.timeMs ? formatClock(theirs.timeMs) : '–'}</td>
            </tr>
          </tbody>
        </table>
        {decided && tally && (
          <p className="duel-end__tally">
            ניצחונות עד היום: אני <b>{tally.wins}</b>, {d.rival.name} <b>{tally.losses}</b>
          </p>
        )}
        <Emotes onPick={view.emote} />
        {error && <p className="duel-end__error">{error}</p>}
        <button className="k-btn k-btn--primary" disabled={(!decided && !turns) || busy} onClick={() => void again()}>
          {busy ? 'מכינים לוחות…' : o.mine === 'lost' && decided ? 'נקמה! 🔥' : 'תחרות נוספת'}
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
