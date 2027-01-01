import { ACHIEVEMENTS, COINS_PER_STAR } from '@krazy/economy';
import { formatClock } from '@krazy/ui';
import { useEffect, useState, type CSSProperties } from 'react';
import { registry } from '../app/games';
import { gx } from '../app/settings';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { GameIcon } from '../components/GameIcon';
import { rulesOf } from '../online/DuelStage';
import { Face } from '../online/faces';
import { iso } from '../online/names';
import { minutesOf } from '../online/length';
import { SEASON_PRIZES, sideOf, takenIn, table, type Line, type Party, type PartySeat, type PartyView } from '../online/party';
import { countsAnswers, firstOf, mostOf, type Round } from '../online/score';
import { Answer } from './Answer';
import '../styles/ranked.css';

/*
 * What is between the rounds of every online game, ranked or with friends, of two or of four: how
 * the last one went, then three games are drawn, each throws one out, and the one that is left is
 * played. Games that were picked by hand come as they are.
 */
export type Phase = 'meet' | 'sum' | 'ban' | 'left' | 'play';
/** Where it stands: by the server's clock, and by what is already known of the round. */
export function phaseOf(p: Party, now: number): Phase {
  if ((p.games?.length ?? 0) > p.round) return now < Date.parse(p.startAt!) ? 'left' : 'play';
  return p.draw && now >= Date.parse(p.drawAt!) ? 'ban' : p.round ? 'sum' : 'meet';
}
/** Me first, then the others. */
const sidesOf = (p: Party): readonly PartySeat[] => [...p.seats].sort((a, b) => Number(b.seat === p.me) - Number(a.seat === p.me) || (p.teams ? a.team - b.team : 0) || a.seat - b.seat);
/** A line of the table for each side, mine first. */
const linesOf = (p: Party): readonly Line[] => [...table(p)].sort((a, b) => Number(b.mine) - Number(a.mine));
const whoIs = (p: Party, s: PartySeat) => (s.seat === p.me ? 'אני' : `${s.human ? '' : '🤖 '}${iso(s.name)}`);
const lineName = (p: Party, l: Line) => (p.teams ? (l.mine ? 'אנחנו' : 'הם') : whoIs(p, l.seats[0]!));
/** Whether a round that `t` took is mine, or my team's. */
const isMine = (p: Party, t: number | null) => t !== null && t === sideOf(p, p.seats.find((s) => s.seat === p.me)!);
const inSeconds = (to: string | null | undefined, now: number) => Math.max(0, Math.ceil((Date.parse(to!) - now) / 1000));

/** The sides, the rounds each has taken, and between two the count. */
function Score({ p }: { p: Party }) {
  const lines = linesOf(p), need = Math.floor(p.total / 2) + 1, two = lines.length === 2;
  if (p.total === 1) return null;
  return (
    <div className={`rk__score ${two ? '' : 'is-many'}`} role="img" aria-label={lines.map((l) => `${lineName(p, l)} ${l.wins}`).join(', ')}>
      {lines.map((l, i) => (
        <span key={l.key} className={i ? 'is-them' : 'is-me'}>
          <Side s={l.seats[0]!} />
          <b>{lineName(p, l)}</b>
          <i>
            {two ? Array.from({ length: need }, (_, n) => <i key={n} className={n < l.wins ? 'is-on' : ''} />) : <strong>{l.wins}</strong>}
          </i>
        </span>
      ))}
      {two && (
        <strong dir="ltr">
          {lines[1]!.wins} : {lines[0]!.wins}
        </strong>
      )}
    </div>
  );
}
const Side = ({ s, full = false, cheer = false }: { s: PartySeat; full?: boolean; cheer?: boolean }) => (s.human ? <Face avatar={s.avatar} full={full} cheer={cheer} /> : <i className={`rk__bot ${full ? 'figure' : 'face'}`}>🤖</i>);
/** Every round that was played, and who took it. */
export function Played({ p }: { p: Party }) {
  const n = Math.min(...p.seats.map((s) => s.rounds.length));
  return (
    <ol className="rk__played" aria-label="הסבבים עד עכשיו">
      {(p.games ?? []).slice(0, n).map((g, i) => {
        const t = takenIn(p, i), mine = isMine(p, t), by = p.seats.find((s) => sideOf(p, s) === t);
        return (
          <li key={i} className={t === null ? '' : mine ? 'is-me' : 'is-them'}>
            <GameIcon id={g} size={34} />
            <small>{t === null ? 'תיקו' : mine ? (p.teams ? 'שלנו' : 'שלי') : p.teams ? 'שלהם' : p.seats.length === 2 ? 'היריב' : iso(by!.name)}</small>
          </li>
        );
      })}
    </ol>
  );
}

const secs = (ms: number, fine = false) => (ms < 60_000 || fine ? `${(ms / 1000).toFixed(fine ? 2 : 1)} שנ׳` : formatClock(ms));
/** What decided it, in one line. Whatever the round is compared by is said here. */
function why(p: Party, at: number): string {
  const id = p.games![at]!, rounds = p.seats.map((s) => s.rounds[at]!), first = firstOf(id, rounds);
  if (rounds.some((r) => r.walk)) return 'החיבור של הצד השני נפל, והסבב עובר למי שנשאר';
  if (!first) return 'אף אחד לא התקדם, או שהכול יצא שווה';
  if (countsAnswers(id)) return first.by === 3 ? 'אותו מספר נקודות, והזמן הקצר קבע' : 'יותר נקודות לוקח';
  return first.by === 0 ? 'הפתרון הראשון לוקח את הסבב' : first.by === 1 ? 'אף אחד לא פתר, וההתקדמות על הלוח קבעה' : first.by === 2 ? 'אותה התקדמות, והדיוק קבע' : 'אותה התקדמות ואותו דיוק, והזמן קבע';
}
/** How the round that just ended went: who took it and by what, both sides in numbers, and the answer. */
export function Summary({ p, view, at, onDone }: { p: Party; view: PartyView; at: number; /** After the last one: on to the result. */ onDone?: () => void }) {
  const game = registry.get(p.games![at]!), id = game.meta.id, t = takenIn(p, at), sides = sidesOf(p), mine = isMine(p, t), by = p.seats.find((s) => sideOf(p, s) === t), last = onDone !== undefined, [said, setSaid] = useState(false), left = inSeconds(p.drawAt, view.now);
  useEffect(() => {
    if (mine) sfx.win();
    // Once, when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!onDone) return;
    const timer = window.setTimeout(onDone, 5_000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const all = sides.map((s) => s.rounds[at]!), done = all.filter((x) => x.solved).map((x) => x.ms).sort((a, b) => a - b), close = all.length === 2 && Math.abs(all[0]!.ms - all[1]!.ms) < 100, tight = done.length > 1 && done[1]! - done[0]! < 100;
  const how = (r: Round): readonly [string, string] =>
    r.away ? ['החיבור נפל', ''] : countsAnswers(id) ? [`${r.score ?? 0} מתוך ${mostOf(id)}`, secs(r.ms, close)] : [r.solved ? `נפתר ב־${secs(r.ms, tight)}` : `${Math.floor((r.at ?? 0) * 100)}% מהלוח`, `דיוק ${Math.round((r.acc ?? 1) * 100)}%`];
  return (
    <div className="rk is-sum">
      <small className="rk__at">
        סיכום סבב {at + 1} · {game.meta.name}
      </small>
      <h2 className={mine ? 'is-me' : t === null ? '' : 'is-them'}>{t === null ? 'אף אחד לא לקח' : mine ? (p.teams ? 'הסבב שלנו! 🔥' : 'הסבב שלך! 🔥') : p.teams ? 'הסבב שלהם' : <>הסבב של {iso(by!.name)}</>}</h2>
      <p className="rk__why">{why(p, at)}</p>
      <div className={`rk__two is-${sides.length}`}>
        {sides.map((s) => {
          const [big, small] = how(s.rounds[at]!);
          return (
            <span key={s.seat} className={t === sideOf(p, s) ? 'is-up' : ''}>
              <Side s={s} full cheer={t === sideOf(p, s)} />
              <b>{whoIs(p, s)}</b>
              <strong>{big}</strong>
              <small>{small}</small>
            </span>
          );
        })}
      </div>
      <Answer game={game} board={p.boards?.[at]} />
      <Score p={p} />
      <button className="k-btn k-btn--primary" disabled={said} onClick={() => (onDone ? onDone() : (setSaid(true), view.next()))}>
        {last ? 'לתוצאה' : said ? (p.seats.length === 2 ? 'מחכים ליריב' : 'מחכים לכולם') : `לסבב ${at + 2} · ${left}`}
      </button>
    </div>
  );
}

/** Three are drawn, and one goes. Then what both threw out, and what is left. */
export function Draw({ p, view }: { p: Party; view: PartyView }) {
  const [me, ...others] = sidesOf(p) as [PartySeat, ...PartySeat[]], one = others.length === 1, them = others[0]!, set = (p.games?.length ?? 0) > p.round, game = set ? p.games![p.round]! : null, [picked, setPicked] = useState<number | null>(null);
  const mine = me.ban ?? picked, chose = mine !== null && mine !== undefined, left = inSeconds(set ? p.startAt : p.banUntil, view.now), all = p.draw ?? [];
  useEffect(() => sfx.reveal('rare'), []);
  useEffect(() => {
    if (set) sfx.reveal('epic');
  }, [set]);
  useEffect(() => {
    if (left > 0 && left <= 3) sfx.tap();
  }, [left]);
  return (
    <div className={`rk is-draw ${set ? 'is-set' : ''}`}>
      <small className="rk__at">
        סבב {p.round + 1} מתוך {p.total}
      </small>
      <h2>{game ? registry.get(game).meta.name : !chose ? 'איזה משחק מעיפים?' : one ? 'מחכים ליריב…' : 'מחכים לכולם…'}</h2>
      <div className={`rk__cards is-${all.length}`} role="group" aria-label="שלושת המשחקים בהגרלה">
        {all.map((g, i) => {
          const meta = registry.get(g).meta, byMe = mine === i, by = others.filter((s) => s.ban === i), byThem = by.length > 0, out = (byMe || byThem) && !(set && g === game && all.length > 1 && !one);
          return (
            <button key={i} className={`${out ? 'is-out' : ''} ${g === game ? 'is-left' : ''}`} style={{ '--n': i } as CSSProperties} disabled={set || (one && byThem) || chose} onClick={() => (sfx.tap(), setPicked(i), view.ban(i))} aria-label={set ? `${meta.name}${g === game ? ', המשחק שנשאר' : ', בחוץ'}` : `להעיף את ${meta.name}`}>
              <GameIcon id={g} size={64} />
              <b>{meta.name}</b>
              <small>{out ? (byMe && byThem ? (one ? 'העיפו שניכם' : `אני ועוד ${by.length}`) : byMe ? 'אני' : by.map((s) => iso(s.name)).join(', ')) : g === game ? 'משחקים!' : set ? 'לא עלה' : `כ־${minutesOf(g, p.level)} דק׳`}</small>
              {out && <i aria-hidden="true">✕</i>}
            </button>
          );
        })}
      </div>
      <b className="rk__clock" role="timer">
        {left}
      </b>
      <p>{game ? <>{rulesOf(registry.get(game), 1)[0]} {countsAnswers(game) ? 'מי שצובר יותר נקודות לוקח.' : 'הפתרון הראשון לוקח.'}</> : !chose ? (one ? 'כל אחד מעיף אחד. מה שנשאר, משחקים.' : 'כל אחד מעיף אחד. המשחק שהעיפו הכי פחות נשאר.') : one ? (them.banned ? 'גם היריב כבר העיף.' : <>מחכים לבחירה של {iso(them.name)}.</>) : `העיפו כבר ${p.seats.filter((s) => s.banned).length} מתוך ${p.seats.length}.`}{game && p.long && ` עד ${Math.round((Date.parse(p.endAt!) - Date.parse(p.startAt!)) / 60_000)} דק׳ לסבב.`}</p>
      <Score p={p} />
    </div>
  );
}

/* ---------- the way in, and the rating after ---------- */

/** What is known of the wait, and nothing that is not: how long so far, and how many are looking. */
export function Queue({ p, now, name }: { p: Party; now: number; name: string }) {
  const [at, all] = p.queue ?? [1, 1];
  return (
    <dl className="rk__queue">
      <div>
        <dt>מחכים</dt>
        <dd dir="ltr">{formatClock(Math.max(0, now - Date.parse(p.createdAt)))}</dd>
      </div>
      <div>
        <dt>מחפשים עכשיו</dt>
        <dd>{all === 1 ? 'רק אני' : all}</dd>
      </div>
      {all > 1 && (
        <div>
          <dt>מקום בתור</dt>
          <dd>{at}</dd>
        </div>
      )}
      <div>
        <dt>מחובר בשם</dt>
        <dd>{iso(name)}</dd>
      </div>
    </dl>
  );
}
/** The rating before and after, for both, and how far the next cup is. */
export function Rating({ p }: { p: Party }) {
  const [moved, setMoved] = useState(false), me = sidesOf(p)[0]!, next = SEASON_PRIZES.find((c) => c.at > (me.flames ?? 0)), from = [...SEASON_PRIZES].reverse().find((c) => c.at <= (me.flames ?? 0))?.at ?? 0;
  useEffect(() => {
    const t = window.setTimeout(() => setMoved(true), 500);
    return () => window.clearTimeout(t);
  }, []);
  if (me.flames === null || me.flamesWas === null) return null;
  return (
    <div className="rk__rating">
      {sidesOf(p).map((s, i) => {
        const change = (s.flames ?? 0) - (s.flamesWas ?? 0);
        return (
          <p key={s.seat} className={i ? '' : 'is-me'}>
            <span>דירוג {i ? iso(s.name) : 'שלי'}</span>
            <b dir="ltr">
              {s.flamesWas} → 🔥 {moved ? s.flames : s.flamesWas}
            </b>
            <em dir="ltr" className={change > 0 ? 'is-up' : change < 0 ? 'is-down' : ''}>
              {change > 0 ? `+${change}` : change}
            </em>
          </p>
        );
      })}
      {next && (
        <>
          <i aria-hidden="true">
            <i style={{ width: `${(((moved ? me.flames : me.flamesWas) - from) / (next.at - from)) * 100}%` }} />
          </i>
          <small>
            עוד {next.at - me.flames} לגביע {next.cup}
          </small>
        </>
      )}
    </div>
  );
}
/** Everything that came in since the match began, line by line, and the balance that it makes. */
export function Earned({ p }: { p: Party }) {
  const { bonuses, coins, heat } = useWallet(), spice = heat.events.find((e) => e.id === `party:${p.id}`)?.points ?? 0, since = Date.parse(p.createdAt), names = new Map(ACHIEVEMENTS.map((a) => [`ach:${a.id}`, a.name]));
  const rows = bonuses.filter((b) => b.at >= since).map((b) => ({ id: b.id, n: b.coins ?? b.stars * COINS_PER_STAR, name: b.id === `party:${p.id}` ? 'על המשחק' : b.id.startsWith('ach:') ? `הישג: ${gx(names.get(b.id) ?? '')}` : b.id.startsWith('heat:level:') ? `עלייה לרמה ${b.id.slice(11)}` : 'פרסים שלקחת' })).filter((r) => r.n > 0);
  if (!rows.length && !spice) return null;
  return (
    <ul className="rk__earned">
      {rows.map((r) => (
        <li key={r.id}>
          {r.name} <Coins n={r.n} sign="+" size={15} />
        </li>
      ))}
      <li>
        היתרה עכשיו <Coins n={coins} size={15} />
      </li>
      {spice > 0 && (
        <li>
          חריפות <bdi dir="ltr">+{spice} 🌶️</bdi>
        </li>
      )}
    </ul>
  );
}
