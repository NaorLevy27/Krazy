import { COINS_PER_STAR, HEAT_ICON, heatLevel, levelStars } from '@krazy/economy';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { rpc, useOnline } from '../online/account';
import { STOPS } from '../screens/Trail';
import { Coins } from './Coin';
import { HeatBar, heatNumber, HeatRadar } from './Heat';
import { Sheet } from './Sheet';
import '../styles/story.css';

/** Behind the square at the corner of home: how hot, what is next, and where one stands among friends. */
export function HeatCard({ open, onClose }: { open: boolean; onClose(): void }) {
  const navigate = useNavigate();
  const { heat } = useWallet(), { social, session } = useOnline();
  const l = heatLevel(heat.total);
  const friends = social?.friends ?? [], place = friends.filter((f) => (f.heat ?? 0) > heat.total).length + 1;
  const above = friends.filter((f) => (f.heat ?? 0) > heat.total).sort((a, b) => (a.heat ?? 0) - (b.heat ?? 0))[0];
  const [all, setAll] = useState<{ place: number; of: number } | null>(null);
  // Among everyone: only the two numbers come from the server.
  useEffect(() => {
    if (open && session) void rpc<{ place: number; of: number }>('kz_place').then(setAll, () => undefined);
  }, [open, session]);
  // The next level that opens something, and what it opens.
  const stop = Object.keys(STOPS).map(Number).filter((n) => n > l.level).sort((a, b) => a - b)[0];
  const go = (to: string) => () => (onClose(), navigate(to));
  return (
    <Sheet open={open} onClose={onClose} label="החריפות שלי">
      {open && (
        <div className="hc">
          <header>
            <b>{l.level}</b>
            <span>
              <h2>
                {HEAT_ICON} {l.title}
              </h2>
              <small>{l.to === null ? 'הרמה הכי גבוהה שיש' : <>עוד {heatNumber(l.to - heat.total)} לרמה {l.level + 1}, ושם <Coins n={levelStars(l.level + 1) * COINS_PER_STAR} sign="+" size={13} /></>}</small>
            </span>
            <em>{heatNumber(heat.total)}</em>
          </header>
          <nav className="hc__doors" aria-label="עוד">
            {([['👤', 'הפרופיל שלי', '/profile'], ['⚙️', 'הגדרות', '/settings'], ['📖', 'הסברים', '/guide']] as const).map(([icon, name, to]) => (
              <button key={to} onClick={go(to)}>
                <span aria-hidden="true">{icon}</span> {name}
              </button>
            ))}
          </nav>
          <HeatBar total={heat.total} />
          <button className="hc__row" onClick={go('/friends')}>
            <i aria-hidden="true">🏅</i>
            <span>
              {friends.length ? (
                <>
                  <b>
                    מקום {place} מתוך {friends.length + 1} בין החברים
                  </b>
                  <small>{above ? <>עוד {heatNumber((above.heat ?? 0) - heat.total + 1)} ועוברים את <bdi>{above.name}</bdi></> : 'אף אחד לא חריף יותר'}{all && all.of > friends.length + 1 && ` · ${all.place} מתוך ${all.of} בכל Krazy`}</small>
                </>
              ) : (
                <>
                  <b>איפה עומדים מול חברים?</b>
                  <small>מוסיפים חבר, והמקום יופיע כאן</small>
                </>
              )}
            </span>
            ‹
          </button>
          {stop !== undefined && (
            <button className="hc__row" onClick={go('/levels')}>
              <i aria-hidden="true">🔓</i>
              <span>
                <b>מה נפתח ברמה {stop}</b>
                <small>{STOPS[stop]}</small>
              </span>
              ‹
            </button>
          )}
          <HeatRadar events={heat.events} />
        </div>
      )}
    </Sheet>
  );
}
