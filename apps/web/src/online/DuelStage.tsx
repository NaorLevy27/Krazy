import type { AnyGameModule } from '@krazy/game-sdk';
import { formatClock } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DIFFICULTY_LABEL } from '../app/labels';
import { gx } from '../app/settings';
import { useAvatar } from '../app/avatar';
import { refreshSocial, sayError, useOnline, type DuelPlayer } from './account';
import { challenge, duelPath, EMOTES, solvedIn, type DuelView } from './duel';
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
          <p>{d.players[d.rival.id]?.finishedAt ? `${d.rival.name} כבר אחרי הסיבוב. את התוצאה רואים אחרי שמסיימים.` : `בדיוק אותם לוחות. ${d.rival.name} בתור אחריך, מתי שנוח.`}</p>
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
          <p>בדיוק אותם לוחות לשניכם.</p>
        </>
      )}
      <ul className="duel-lobby__rules">
        <li>
          {view.total > 1 ? `${view.total} לוחות, ` : ''}
          <b>מי שפותר יותר מנצח</b>. פתרתם אותו דבר? מי שסיים קודם.
        </li>
        <li>אין לבבות ואין פסילה: לא הצליח, ממשיכים. גם אין רמזים.</li>
        {game.meta.howTo
          .filter((line) => !/לבב|בלב|לב אחד|מורידה לב|מותר לטעות|פריסטייל/.test(line))
          .slice(0, 3)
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

/** Both players' progress, above the board. */
export function DuelBar({ view, mine }: { view: DuelView; mine: number }) {
  const d = view.duel;
  const [picking, setPicking] = useState(false);
  const incoming = useIncoming(d?.players[d.rival.id]);
  if (!d) return null;
  const turns = d.mode === 'turns';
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
  const of = (p: number) => (view.total > 1 ? `${Math.floor(p * view.total + 0.001)}/${view.total}` : `${Math.round(p * 100)}%`);
  const word = turns && d.status === 'playing' ? (rival?.finishedAt ? 'סיום ✓' : 'אחריך') : rival?.gaveUp ? 'פרישה' : rival?.finishedAt ? (rival.solved ? 'סיום ✓' : 'סיום') : of(theirs);
  return (
    <div className="duel-bar">
      {row('אני', mine, 'is-me', of(mine))}
      {row(d.rival.name, theirs, 'is-rival', word)}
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

/** Who won, over the finished board. */
export function DuelResult({ view, game, onClose }: { view: DuelView; game: AnyGameModule; onClose(): void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const d = view.duel;
  const { social } = useOnline();
  const incoming = useIncoming(d?.players[d.rival.id]);
  const decided = d?.status === 'done';
  // The score between the two, this match included.
  useEffect(() => {
    if (decided) void refreshSocial().catch(() => undefined);
  }, [decided]);
  if (!d) return null;
  const mine = d.players[view.me], theirs = d.players[d.rival.id];
  const turns = d.mode === 'turns';
  const tally = social?.friends.find((f) => f.id === d.rival.id);
  const lost = decided && d.winner === d.rival.id;
  const won = decided && d.winner === view.me;
  const title = !decided ? (turns ? 'סיימת! 👏' : 'סיימת! מחכים לתוצאה…') : won ? 'ניצחת! 🏆' : d.winner ? `הפעם הניצחון של ${d.rival.name}` : 'תיקו!';
  const line = (p?: typeof mine) => {
    if (!p) return '';
    if (p.gaveUp) return 'פרישה';
    if (!p.finishedAt) return turns ? 'עוד בדרך' : `באמצע, ${Math.floor(p.progress * view.total + 0.001)}/${view.total}`;
    return `${solvedIn(p.score)}/${view.total} נפתרו · ${formatClock(p.timeMs ?? 0)}`;
  };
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
  return (
    <div className={`duel-end ${won ? 'is-won' : ''}`} role="dialog" aria-label="תוצאת הדו־קרב">
      <div className="duel-end__card">
        <Versus rival={d.rival} cheer={!decided ? null : won ? 'me' : lost ? 'rival' : null} />
        {incoming && <span className="duel-end__pop">{incoming}</span>}
        <h2>{title}</h2>
        {!decided && turns && <p>עכשיו התור של {d.rival.name}. התוצאה תחכה לך במסך החברים.</p>}
        <p className="duel-end__game">
          {game.meta.name} · {DIFFICULTY_LABEL[d.difficulty]}
        </p>
        <dl>
          <dt>אני</dt>
          <dd>{line(mine)}</dd>
          <dt>{d.rival.name}</dt>
          <dd>{line(theirs)}</dd>
        </dl>
        {decided && tally && (
          <p className="duel-end__tally">
            המאזן ביניכם <b dir="ltr">{`${tally.losses} : ${tally.wins}`}</b>
          </p>
        )}
        <Emotes onPick={view.emote} />
        {error && <p className="duel-end__error">{error}</p>}
        <button className="k-btn k-btn--primary" disabled={(!decided && !turns) || busy} onClick={() => void again()}>
          {busy ? 'שולחים הזמנה…' : lost ? 'נקמה! 🔥' : 'סיבוב נוסף'}
        </button>
        <button className="k-btn k-btn--secondary" onClick={() => navigate('/friends', { replace: true })}>
          לחברים
        </button>
        <button className="duel-end__look" onClick={onClose}>
          {view.through ? 'להסתכל על הלוח' : 'להמשיך לפתור'}
        </button>
      </div>
    </div>
  );
}
