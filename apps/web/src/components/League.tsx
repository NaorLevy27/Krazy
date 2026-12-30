import { HEAT_ICON, leagueOf, leaguePrizes, LEAGUES, wearById, wearId, weekOf } from '@krazy/economy';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { useWallet } from '../app/wallet';
import { useOnline } from '../online/account';
import { AvatarArt } from '../world/AvatarArt';
import { toName } from '../app/labels';
import { heatNumber } from './Heat';
import { Sheet } from './Sheet';
import '../styles/league.css';

const SEEN = 'krazy.league.seen';
const seenWeek = () => {
  try {
    return localStorage.getItem(SEEN) ?? '';
  } catch {
    return '';
  }
};

/** Whoever reached a league has its prize in the wardrobe, also when it was reached before there were any. */
export function LeagueKeeper() {
  const { ready, heat, purchases, buyOnce } = useWallet();
  useEffect(() => {
    if (!ready) return;
    const next = leaguePrizes(leagueOf(heat.events, Date.now()).weeks).find((id) => !purchases.some((p) => p.itemId === wearId(id)));
    if (next) void buyOnce(wearId(next), 0);
  }, [ready, heat.events, purchases, buyOnce]);
  return null;
}

/** The week as it stands, for the card and for the line after a game. */
export function useLeague() {
  const { heat } = useWallet(), { social } = useOnline(), now = weekOf(Date.now()), l = leagueOf(heat.events, Date.now()), at = LEAGUES[l.league]!;
  const others = (social?.friends ?? []).map((f) => ({ id: f.id, name: f.name, heat: f.weekKey === now.key ? (f.weekHeat ?? 0) : 0 }));
  return { now, l, at, others, place: others.filter((f) => f.heat > l.heat).length + 1 };
}
/** After a game: what it did for the week. */
export function LeagueLine() {
  const { l, at, others, place } = useLeague(), next = LEAGUES[l.league + 1];
  return (
    <p className="done__league">
      <b>
        {at.icon} ליגת {at.name}
      </b>
      <span>
        {heatNumber(l.heat)} {HEAT_ICON} השבוע
        {others.length > 0 && ` · מקום ${place} מתוך ${others.length + 1}`}
        {l.heat < at.stay ? ` · עוד ${heatNumber(at.stay - l.heat)} כדי להישאר` : at.up !== null && (l.heat >= at.up ? ' · עולים!' : ` · עוד ${heatNumber(at.up - l.heat)} ${toName(next!.name)}`)}
      </span>
    </p>
  );
}

/** One line of the week: the league, the place among friends, which way it goes and what waits above. */
export function LeagueCard() {
  const navigate = useNavigate();
  const { purchases } = useWallet(), avatar = useAvatar(), { now, l, at, others, place } = useLeague();
  const [open, setOpen] = useState(false), [seen, setSeen] = useState(seenWeek);
  const last = l.weeks.at(-1);
  const days = Math.max(1, Math.ceil((now.start + 7 * 86_400_000 - Date.now()) / 86_400_000));
  const table = [{ id: '', name: 'אני', heat: l.heat }, ...others].sort((a, b) => b.heat - a.heat);
  const next = LEAGUES[l.league + 1], up = at.up !== null && l.heat >= at.up, safe = l.heat >= at.stay;
  // A week without a game changes nothing, so before the first one there is nothing to lose.
  const way = up ? 'up' : safe || !l.heat ? 'stay' : 'down';
  const rose = last && last.to > last.league && seen !== last.key ? last : null;
  const line = rose ? `עלית לליגת ${at.name}! הפרס במלתחה 🎁` : up ? `עולים לליגת ${next!.name} בסוף השבוע!` : way === 'down' ? `עוד ${heatNumber(at.stay - l.heat)} ${HEAT_ICON} כדי להישאר בליגה` : at.up !== null ? `עוד ${heatNumber(at.up - l.heat)} ${HEAT_ICON} לליגת ${next!.name}` : 'הליגה הכי גבוהה';
  const show = () => {
    setOpen(true);
    if (!last) return;
    setSeen(last.key);
    try {
      localStorage.setItem(SEEN, last.key);
    } catch {
      // Said again next time.
    }
  };
  return (
    <>
      <button className={`lgc is-${way} ${rose ? 'is-new' : ''}`} style={{ '--lg': at.color } as React.CSSProperties} aria-haspopup="dialog" onClick={show}>
        <span aria-hidden="true">{at.icon}</span>
        <span>
          <b>
            ליגת {at.name}
            <em>{way === 'up' ? '▲ עולים' : way === 'down' ? '▼ אזור ירידה' : '● נשארים'}</em>
          </b>
          <i>
            <i style={{ width: `${Math.min(100, (l.heat / (at.up ?? at.stay)) * 100)}%` }} />
          </i>
          <small>
            <strong>{heatNumber(l.heat)} {HEAT_ICON} השבוע</strong> · {line}
          </small>
        </span>
        <span className="lgc__place">
          <b>{others.length ? `מקום ${place}` : days === 1 ? 'היום' : `${days} ימים`}</b>
          <small>{others.length ? `מתוך ${table.length}` : days === 1 ? 'מסתיים' : 'לסיום'}</small>
        </span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label="הליגה השבועית">
        {open && (
          <div className="lgs">
            <h2>
              {at.icon} ליגת {at.name}
            </h2>
            <p>
              {line}. {days === 1 ? 'השבוע מסתיים היום.' : `עוד ${days} ימים לסוף השבוע.`}
            </p>
            <ul className="lgs__zones" aria-label="מה קורה בסוף השבוע">
              {at.up !== null && (
                <li className={way === 'up' ? 'is-on' : ''}>
                  ▲ מ־{heatNumber(at.up)} {HEAT_ICON}
                  <small>עולים {toName(next!.name)}</small>
                </li>
              )}
              <li className={safe && !up ? 'is-on' : ''}>
                ● {at.stay ? `מ־${heatNumber(at.stay)}` : 'כל תוצאה'} {at.stay > 0 && HEAT_ICON}
                <small>נשארים ב{at.name}</small>
              </li>
              {at.stay > 0 && (
                <li className={way === 'down' ? 'is-on is-low' : ''}>
                  ▼ פחות מ־{heatNumber(at.stay)} {HEAT_ICON}
                  <small>יורדים ל{LEAGUES[l.league - 1]!.name}</small>
                </li>
              )}
            </ul>
            <p>
              צברת השבוע <b>{heatNumber(l.heat)} {HEAT_ICON}</b>. הנקודות הן החריפות שמקבלים על כל משחק.
            </p>
            {others.length ? (
              <ol className="lgs__table">
                {table.map((r) => (
                  <li key={r.id} className={r.id ? '' : 'is-me'}>
                    <i>{table.findIndex((x) => x.heat === r.heat) + 1}</i>
                    <b dir="auto">{r.name}</b>
                    <span>
                      {heatNumber(r.heat)} {HEAT_ICON}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <button className="k-btn k-btn--secondary" onClick={() => navigate('/friends')}>
                להזמין חבר ולראות מי במקום הראשון
              </button>
            )}
            <h3>הליגות, והפרס שמחכה בכל אחת</h3>
            <ol className="lgs__all">
              {LEAGUES.map((x, i) => {
                const w = x.prize ? wearById(x.prize) : null, has = !!w && purchases.some((p) => p.itemId === wearId(w.id));
                return (
                  <li key={x.name} className={i === l.league ? 'is-here' : ''}>
                    {w ? (
                      <svg viewBox="-42 -92 84 98" aria-hidden="true">
                        <AvatarArt a={{ ...avatar, extra: null, pet: null, aura: w.id }} />
                      </svg>
                    ) : (
                      <i aria-hidden="true">{x.icon}</i>
                    )}
                    <span>
                      <b>
                        {x.icon} {x.name}
                      </b>
                      <small>{i === 0 ? 'מכאן מתחילים' : `${heatNumber(LEAGUES[i - 1]!.up!)} ${HEAT_ICON} בשבוע בליגת ${LEAGUES[i - 1]!.name}`}</small>
                      {w && <small className={has ? 'is-mine' : ''}>{has ? `✓ ${w.name}, במלתחה` : `הפרס: ${w.name}`}</small>}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p>שבוע בלי משחק לא מוריד ליגה. פרס שהושג נשאר לתמיד, ופעם בחודש השבוע הכי טוב הופך לבובה.</p>
          </div>
        )}
      </Sheet>
    </>
  );
}
