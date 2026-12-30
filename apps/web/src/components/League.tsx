import { HEAT_ICON, leagueOf, leaguePrizes, LEAGUES, wearById, wearId, weekOf } from '@krazy/economy';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { useWallet } from '../app/wallet';
import { useOnline } from '../online/account';
import { AvatarArt } from '../world/AvatarArt';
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

/** One line of the week: the league, the place among friends, which way it goes and what waits above. */
export function LeagueCard() {
  const navigate = useNavigate();
  const { heat, purchases } = useWallet(), { social } = useOnline(), avatar = useAvatar();
  const [open, setOpen] = useState(false), [seen, setSeen] = useState(seenWeek);
  const now = weekOf(Date.now()), l = leagueOf(heat.events, Date.now()), at = LEAGUES[l.league]!, last = l.weeks.at(-1);
  const days = Math.max(1, Math.ceil((now.start + 7 * 86_400_000 - Date.now()) / 86_400_000));
  const others = (social?.friends ?? []).map((f) => ({ id: f.id, name: f.name, heat: f.weekKey === now.key ? (f.weekHeat ?? 0) : 0 }));
  const table = [{ id: '', name: 'אני', heat: l.heat }, ...others].sort((a, b) => b.heat - a.heat), place = others.filter((f) => f.heat > l.heat).length + 1;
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
            <em>{way === 'up' ? '▲ עולים' : way === 'down' ? '▼ בסכנה' : '● נשארים'}</em>
          </b>
          <i>
            <i style={{ width: `${Math.min(100, (l.heat / (at.up ?? at.stay)) * 100)}%` }} />
          </i>
          <small>{line}</small>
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
