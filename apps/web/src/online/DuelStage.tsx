import type { AnyGameModule } from '@krazy/game-sdk';
import { formatClock } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DIFFICULTY_LABEL } from '../app/labels';
import { gx } from '../app/settings';
import { useAvatar } from '../app/avatar';
import { registry } from '../app/games';
import { GameIcon } from '../components/GameIcon';
import { ROUND_MAX, SOLVE, SPEED, countsAnswers, pointsOf, prize, roundsWon, roundWinner, type Round } from './score';
import { refreshSocial, sayError, useOnline, type DuelPlayer } from './account';
import { challenge, duelPath, EMOTES, formatOf, gamesOf, outcomeOf, resultPair, roundsToWin, type DuelView, type Format } from './duel';
import { Face } from './faces';

/** What the match is about, in the fewest words. The same in the lobby and wherever it is offered. */
export function formatRule(f: Format): string {
  if (f.by === 'points') return `${f.rounds} סבבים. פתרון שווה ${SOLVE} נקודות, ועד ${SPEED} על מהירות. סך הנקודות קובע.`;
  if (f.rounds === 1) return 'סבב אחד. מי שפותר בפחות זמן מנצח.';
  return `בכל סבב מנצח מי שפתר בפחות זמן. הראשון שלוקח ${roundsToWin(f.rounds)} סבבים מנצח.`;
}

const rulesOf = (game: AnyGameModule, n: number) =>
  game.meta.howTo
    .filter((line) => !/לבב|בלב|לב אחד|מורידה לב|מותר לטעות|פריסטייל/.test(line))
    .slice(0, n)
    .map((line) => gx(line));

/** Before the match: waiting for the friend, then the count to the start. The rules are here to read. */
export function DuelLobby({ view }: { view: DuelView }) {
  const navigate = useNavigate();
  const d = view.duel;
  const out = () => navigate('/friends', { replace: true });
  if (view.failed && !d) return <Notice title="התחרות לא נטענה" text="כדאי לבדוק את החיבור לאינטרנט, או להזמין מחדש." onOut={out} />;
  if (!d || !view.boardReady) return <Notice title="מכינים את הלוחות…" />;
  if (d.status === 'declined') return <Notice title="הפעם לא" text={`ל${d.rival.name} לא מתאים עכשיו. אפשר להזמין שוב אחר כך.`} onOut={out} />;
  if (d.status === 'cancelled') return <Notice title="ההזמנה בוטלה" text="אפשר להזמין שוב ממסך החברים." onOut={out} />;
  const turns = d.mode === 'turns';
  const f = formatOf(d);
  const played = d.players[d.rival.id]?.finishedAt;
  const secs = view.startsIn === null ? null : Math.ceil(view.startsIn / 1000);
  const games = gamesOf(d);
  return (
    <div className="duel-lobby" role="status">
      <p className="duel-lobby__format">
        {f.icon} {f.name}
      </p>
      <Versus rival={d.rival} />
      {turns ? (
        <>
          <h2>{played ? 'תורך!' : 'מתחילים?'}</h2>
          <p>
            {!played
              ? `משחקים את כל הסבבים, ואז התור של ${d.rival.name}, תוך 3 ימים.`
              : f.by === 'points'
                ? `${d.rival.name} עם ${d.players[d.rival.id]!.score ?? 0} נקודות. צריך לעקוף!`
                : `${d.rival.name} כבר אחרי הסבבים. אחרי כל סבב יתגלה מי לקח אותו.`}
          </p>
          <button className="k-btn k-btn--primary duel-lobby__go" onClick={view.begin}>
            יאללה, לשחק
          </button>
        </>
      ) : secs === null ? (
        <>
          <h2>{d.mine ? `מחכים ל${d.rival.name}…` : 'מתחילים עוד רגע…'}</h2>
          <p>מתחילים אצל שניכם באותו רגע.</p>
        </>
      ) : (
        <>
          <h2 className="duel-lobby__count" key={secs}>
            {secs}
          </h2>
          <p>אותם לוחות לשניכם, באותו רגע.</p>
        </>
      )}
      <ol className="duel-lobby__games" aria-label="המשחקים לפי הסדר">
        {games.map((g, i) => (
          <li key={i}>
            <GameIcon id={g} size={40} />
            <small>{registry.get(g).meta.name}</small>
          </li>
        ))}
      </ol>
      <ul className="duel-lobby__rules">
        <li>
          <b>{formatRule(f)}</b>
        </li>
        <li>🏆 למנצח כוכבים כפולים, עד {prize(ROUND_MAX * view.total, d.difficulty, 'won')} ★.</li>
        <li>
          בלי לבבות ובלי רמזים.{turns ? '' : ' אחרי כל סבב מחכים זה לזה, ולמי שנשאר יש דקה.'}
        </li>
        {view.game && rulesOf(view.game, 2).map((line) => <li key={line}>{line}</li>)}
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

/** Both players above the board: rounds taken and how this one goes, or the points as they grow. */
export function DuelBar({ view }: { view: DuelView }) {
  const d = view.duel;
  const [picking, setPicking] = useState(false);
  const incoming = useIncoming(d?.players[d.rival.id]);
  if (!d) return null;
  const turns = d.mode === 'turns', best = d.format === 'best';
  const rival = d.players[d.rival.id];
  // In turns the other side's later rounds are not given away.
  const theirs = view.theirs.slice(0, turns ? view.rounds.length : undefined);
  const [won, lost] = roundsWon(view.rounds, theirs);
  const ended = view.rounds.length > view.at, theyEnded = theirs.length > view.at;
  const waiting = turns && !rival?.finishedAt;
  const theirPoints = turns ? pointsOf(theirs) : (rival?.score ?? 0);
  const full = ROUND_MAX * view.total;
  const row = (name: string, share: number, cls: string, note: string, leads: boolean) => (
    <div className={`duel-bar__row ${cls}`} role="group" aria-label={`${name}: ${note}`}>
      <span className="duel-bar__name">
        {leads && <span aria-hidden="true">👑 </span>}
        {name}
      </span>
      <span className="duel-bar__track">
        <span style={{ width: `${Math.round(Math.min(1, share) * 100)}%` }} />
      </span>
      <span className="duel-bar__note">{note}</span>
    </div>
  );
  const pips = (n: number) => '●'.repeat(n) + '○'.repeat(Math.max(0, roundsToWin(view.total) - n));
  return (
    <div className="duel-bar">
      {best ? row('אני', ended ? 1 : view.progress, 'is-me', pips(won), won > lost) : row('אני', view.points / full, 'is-me', String(view.points), !waiting && view.points > theirPoints)}
      {best
        ? row(d.rival.name, theyEnded ? 1 : turns ? 0 : (rival?.progress ?? 0), 'is-rival', waiting ? 'בתור' : pips(lost), lost > won)
        : row(d.rival.name, theirPoints / full, 'is-rival', waiting ? 'בתור' : String(theirPoints), !waiting && theirPoints > view.points)}
      {view.left !== null && (
        <p className="duel-bar__last" role="status">
          {d.rival.name} כבר בסוף הסבב! נשארו לך {Math.ceil(view.left / 1000)} שניות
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

/** How a round went, in a cell: the time when solved, else what it reached. */
const said = (r: Round | undefined, gameId: string) =>
  !r ? '–' : countsAnswers(gameId) ? `${r.base}% · ${clock(r.ms)}` : r.solved ? clock(r.ms) : 'לא נפתר';
/** Tenths matter when the shorter time takes the round. */
const clock = (ms: number) => (ms < 60_000 ? `${(ms / 1000).toFixed(1)} שנ׳` : formatClock(ms));

/** Between rounds: waiting for the other side, then who took it, the score, and what comes next. */
export function RoundCard({ view }: { view: DuelView }) {
  const d = view.duel;
  const i = view.rounds.length - 1;
  const mine = view.rounds[i], theirs = view.theirs[i];
  if (!d || !mine || !view.game) return null;
  const best = d.format === 'best', turns = d.mode === 'turns';
  const w = theirs ? roundWinner(mine, theirs) : 0;
  const [won, lost] = roundsWon(view.rounds, view.theirs.slice(0, i + 1));
  const next = view.nextGame;
  return (
    <div className="round-card" role="status">
      <span>
        סבב {i + 1} מתוך {view.total} · {view.game.meta.name}
      </span>
      {theirs ? (
        <>
          <strong className={w < 0 ? 'is-won' : ''}>{w < 0 ? 'הסבב שלך! 🔥' : w > 0 ? `הסבב של ${d.rival.name}` : 'אף אחד לא לקח'}</strong>
          <div className="round-card__two">
            <span>
              אני
              <b>{best ? said(mine, view.game.meta.id) : `+${mine.base + mine.speed}`}</b>
            </span>
            <span>
              {d.rival.name}
              <b>{best ? said(theirs, view.game.meta.id) : `+${theirs.base + theirs.speed}`}</b>
            </span>
          </div>
          <span className="round-card__score">
            {best ? 'סבבים' : 'נקודות'}: אני <b>{best ? won : view.points}</b>, {d.rival.name} <b>{best ? lost : pointsOf(view.theirs.slice(0, i + 1))}</b>
          </span>
        </>
      ) : (
        <>
          <strong>{best ? said(mine, view.game.meta.id) : `+${mine.base + mine.speed} נקודות`}</strong>
          {!turns && <span>מחכים ל{d.rival.name}… יש עד דקה לסיים</span>}
        </>
      )}
      {next && (theirs || turns) && (
        <div className="round-card__next">
          <GameIcon id={next.meta.id} size={40} />
          <span>
            <b>הבא: {next.meta.name}</b>
            <small>{rulesOf(next, 1)[0]}</small>
          </span>
        </div>
      )}
      {turns ? (
        <button className="k-btn k-btn--primary k-btn--block" onClick={view.next}>
          לסבב {i + 2}
        </button>
      ) : (
        theirs && <span className="round-card__in">{view.nextIn === null ? 'עוד רגע…' : `מתחילים בעוד ${Math.ceil(view.nextIn / 1000)}`}</span>
      )}
    </div>
  );
}

/** Who won, by how much, and what it paid. */
export function DuelResult({ view, onClose }: { view: DuelView; onClose(): void }) {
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
  const turns = d.mode === 'turns', best = d.format === 'best';
  const f = formatOf(d), games = gamesOf(d);
  const o = outcomeOf(d, view.me);
  const tally = social?.friends.find((x) => x.id === d.rival.id);
  const [my, their] = decided ? resultPair(d, view.me) : [view.points, 0];
  const title = !decided ? (turns ? 'סיימת! 👏' : 'רגע, בודקים מי ניצח…') : o.mine === 'won' ? 'ניצחת! 🏆' : o.mine === 'lost' ? 'הפסדת הפעם' : 'תיקו!';
  const why = !decided
    ? turns
      ? `עכשיו התור של ${d.rival.name}, ונודיע לך מי ניצח.`
      : `מחכים ל${d.rival.name}, יש עד דקה לסיים.`
    : theirs?.gaveUp
      ? `${d.rival.name} באמצע ויתור, והניצחון שלך.`
      : mine?.gaveUp
        ? `יצאת באמצע, אז הניצחון של ${d.rival.name}.`
        : o.mine === 'draw'
          ? 'אף אחד לא הצליח יותר.'
          : my === their
            ? 'שוויון, והזמן הקצר הכריע.'
            : best
              ? view.total === 1
                ? o.mine === 'won'
                  ? 'פתרת בפחות זמן.'
                  : `${d.rival.name} עם תוצאה טובה יותר.`
                : o.mine === 'won'
                  ? `לקחת ${my} סבבים מול ${their}.`
                  : `${d.rival.name} עם ${their} סבבים, ואצלך ${my}.`
              : o.mine === 'won'
                ? `צברת ${my - their} נקודות יותר.`
                : `היו חסרות לך ${their - my} נקודות.`;
  const again = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await challenge(d.rival.id, games, d.difficulty, d.mode ?? 'live', f.by);
      navigate(duelPath(next), { replace: true });
    } catch (e) {
      setError(sayError(e));
      setBusy(false);
    }
  };
  const shown = Array.from({ length: view.total }, (_, i) => i).filter((i) => view.rounds[i] || (decided && theirs?.rounds?.[i]));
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
            {f.name} · {DIFFICULTY_LABEL[d.difficulty]}
          </caption>
          <thead>
            <tr>
              <td />
              <th scope="col">אני</th>
              <th scope="col">{d.rival.name}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((i) => {
              const a = view.rounds[i], b = decided ? theirs?.rounds?.[i] : undefined;
              const w = a && b ? roundWinner(a, b) : 0;
              const g = games[i % games.length]!;
              return (
                <tr key={i}>
                  <th scope="row">
                    {i + 1}. {registry.get(g).meta.name}
                  </th>
                  <td className={w < 0 ? 'is-took' : ''}>{best ? said(a, g) : a ? a.base + a.speed : '–'}</td>
                  <td className={w > 0 ? 'is-took' : ''}>{best ? said(b, g) : b ? b.base + b.speed : '–'}</td>
                </tr>
              );
            })}
            {decided && view.total > 1 && (
              <tr className="is-total">
                <th scope="row">{best ? 'סבבים' : 'נקודות'}</th>
                <td>{my}</td>
                <td>{their}</td>
              </tr>
            )}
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
