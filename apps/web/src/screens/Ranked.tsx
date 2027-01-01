import { formatClock } from '@krazy/ui';
import { useEffect, useState, type CSSProperties } from 'react';
import { registry } from '../app/games';
import { sfx } from '../app/sound';
import { GameIcon } from '../components/GameIcon';
import { rulesOf } from '../online/DuelStage';
import { Face } from '../online/faces';
import { iso } from '../online/names';
import { minutesOf } from '../online/length';
import { takenIn, table, type Party, type PartySeat, type PartyView } from '../online/party';
import { countsAnswers } from '../online/score';
import '../styles/ranked.css';

/*
 * What is between the rounds of a ranked match: how the last one went, then three games are drawn,
 * each of the two throws one out, and the one that is left is played.
 */
export type Phase = 'meet' | 'sum' | 'ban' | 'left' | 'play';
/** Where it stands: by the server's clock, and by what is already known of the round. */
export function phaseOf(p: Party, now: number): Phase {
  if ((p.games?.length ?? 0) > p.round) return now < Date.parse(p.startAt!) ? 'left' : 'play';
  return p.draw && now >= Date.parse(p.drawAt!) ? 'ban' : p.round ? 'sum' : 'meet';
}
const sidesOf = (p: Party): readonly [PartySeat, PartySeat] => [p.seats.find((s) => s.seat === p.me)!, p.seats.find((s) => s.seat !== p.me)!];
const inSeconds = (to: string | null | undefined, now: number) => Math.max(0, Math.ceil((Date.parse(to!) - now) / 1000));

/** The two, the rounds each has taken, and the count. */
function Score({ p }: { p: Party }) {
  const sides = sidesOf(p), all = table(p), wins = sides.map((s) => all.find((l) => l.seats[0]!.seat === s.seat)!.wins), need = Math.floor(p.total / 2) + 1;
  return (
    <div className="rk__score" role="img" aria-label={`אני ${wins[0]}, ${iso(sides[1].name)} ${wins[1]}`}>
      {sides.map((s, i) => (
        <span key={s.seat} className={i ? 'is-them' : 'is-me'}>
          <Face avatar={s.avatar} />
          <b>{i ? iso(s.name) : 'אני'}</b>
          <i>
            {Array.from({ length: need }, (_, n) => (
              <i key={n} className={n < wins[i]! ? 'is-on' : ''} />
            ))}
          </i>
        </span>
      ))}
      <strong dir="ltr">
        {wins[1]} : {wins[0]}
      </strong>
    </div>
  );
}
/** Every round that was played, and who took it. */
export function Played({ p }: { p: Party }) {
  const n = Math.min(...p.seats.map((s) => s.rounds.length));
  return (
    <ol className="rk__played" aria-label="הסבבים עד עכשיו">
      {(p.games ?? []).slice(0, n).map((g, i) => {
        const t = takenIn(p, i);
        return (
          <li key={i} className={t === null ? '' : t === p.me ? 'is-me' : 'is-them'}>
            <GameIcon id={g} size={34} />
            <small>{t === null ? 'תיקו' : t === p.me ? 'שלי' : 'היריב'}</small>
          </li>
        );
      })}
    </ol>
  );
}

/** How the round that just ended went. */
export function Summary({ p, view }: { p: Party; view: PartyView }) {
  const at = p.round - 1, game = registry.get(p.games![at]!), t = takenIn(p, at), sides = sidesOf(p), mine = t === p.me, [said, setSaid] = useState(false), left = inSeconds(p.drawAt, view.now);
  useEffect(() => {
    if (mine) sfx.win();
    // Once, when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const how = (s: PartySeat) => {
    const r = s.rounds[at]!;
    return countsAnswers(game.meta.id) ? `${r.base} נקודות` : r.solved ? `נפתר ב־${formatClock(r.ms)}` : `לא נפתר, ${Math.min(99, Math.round((r.base / 80) * 100))}%`;
  };
  return (
    <div className="rk is-sum">
      <small className="rk__at">סיכום סבב {p.round}</small>
      <h2 className={mine ? 'is-me' : t === null ? '' : 'is-them'}>{t === null ? 'אף אחד לא לקח' : mine ? 'הסבב שלך! 🔥' : <>הסבב של {iso(sides[1].name)}</>}</h2>
      <p className="rk__game">
        <GameIcon id={game.meta.id} size={34} /> {game.meta.name}
      </p>
      <div className="rk__two">
        {sides.map((s, i) => (
          <span key={s.seat} className={t === s.seat ? 'is-up' : ''}>
            <Face avatar={s.avatar} full cheer={t === s.seat} />
            <b>{i ? iso(s.name) : 'אני'}</b>
            <small>{how(s)}</small>
          </span>
        ))}
      </div>
      <Score p={p} />
      <Played p={p} />
      <button className="k-btn k-btn--primary" disabled={said} onClick={() => (setSaid(true), view.next())}>
        {said ? 'מחכים ליריב' : `לסבב ${p.round + 1}`} · {left}
      </button>
    </div>
  );
}

/** Three are drawn, and one goes. Then what both threw out, and what is left. */
export function Draw({ p, view }: { p: Party; view: PartyView }) {
  const [me, them] = sidesOf(p), set = (p.games?.length ?? 0) > p.round, game = set ? p.games![p.round]! : null, [picked, setPicked] = useState<number | null>(null);
  const mine = me.ban ?? picked, left = inSeconds(set ? p.startAt : p.banUntil, view.now), all = p.draw ?? [];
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
      <h2>{game ? registry.get(game).meta.name : mine === null || mine === undefined ? 'איזה משחק מעיפים?' : 'מחכים ליריב…'}</h2>
      <div className="rk__cards" role="group" aria-label="שלושת המשחקים בהגרלה">
        {all.map((g, i) => {
          const meta = registry.get(g).meta, byMe = mine === i, byThem = set && them.ban === i, out = byMe || byThem;
          return (
            <button key={i} className={`${out ? 'is-out' : ''} ${g === game ? 'is-left' : ''}`} style={{ '--n': i } as CSSProperties} disabled={set || (mine !== null && mine !== undefined)} onClick={() => (sfx.tap(), setPicked(i), view.ban(i))} aria-label={set ? `${meta.name}${g === game ? ', המשחק שנשאר' : ', בחוץ'}` : `להעיף את ${meta.name}`}>
              <GameIcon id={g} size={64} />
              <b>{meta.name}</b>
              <small>{out ? (byMe && byThem ? 'שניכם העפתם' : byMe ? 'אני' : iso(them.name)) : g === game ? 'משחקים!' : set ? 'לא עלה' : `כ־${minutesOf(g, p.level)} דק׳`}</small>
              {out && <i aria-hidden="true">✕</i>}
            </button>
          );
        })}
      </div>
      <b className="rk__clock" role="timer">
        {left}
      </b>
      <p>{game ? rulesOf(registry.get(game), 1)[0] : mine === null || mine === undefined ? 'כל אחד מעיף אחד. מה שנשאר, משחקים.' : them.banned ? 'גם היריב כבר העיף.' : <>מחכים לבחירה של {iso(them.name)}.</>}</p>
      <Score p={p} />
    </div>
  );
}
