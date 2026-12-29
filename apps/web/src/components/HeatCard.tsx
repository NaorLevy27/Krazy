import { HEAT_ICON, heatLevel, STORY } from '@krazy/economy';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { useOnline } from '../online/account';
import { HeatBar, heatNumber, HeatRadar } from './Heat';
import { Sheet } from './Sheet';
import '../styles/story.css';

/** Behind the square at the corner of home: how hot, what is next, and where one stands among friends. */
export function HeatCard({ open, onClose }: { open: boolean; onClose(): void }) {
  const navigate = useNavigate();
  const { heat, story } = useWallet(), { social } = useOnline();
  const l = heatLevel(heat.total);
  const friends = social?.friends ?? [], place = friends.filter((f) => (f.heat ?? 0) > heat.total).length + 1;
  const above = friends.filter((f) => (f.heat ?? 0) > heat.total).sort((a, b) => (a.heat ?? 0) - (b.heat ?? 0))[0];
  const next = STORY.findIndex((c, i) => c.heat > l.level && story.passed[i] === 0);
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
              <small>{l.to === null ? 'הרמה הכי גבוהה שיש' : `עוד ${heatNumber(l.to - heat.total)} חריפות לרמה ${l.level + 1}`}</small>
            </span>
            <em>{heatNumber(heat.total)}</em>
          </header>
          <HeatBar total={heat.total} />
          <button className="hc__row" onClick={go('/friends')}>
            <i aria-hidden="true">🏅</i>
            <span>
              {friends.length ? (
                <>
                  <b>
                    מקום {place} מתוך {friends.length + 1} בין החברים
                  </b>
                  <small>{above ? <>עוד {heatNumber((above.heat ?? 0) - heat.total + 1)} ועוברים את <bdi>{above.name}</bdi></> : 'אף אחד לא חריף יותר'}</small>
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
          <button className="hc__row" onClick={go('/story')}>
            <i aria-hidden="true">🗺️</i>
            <span>
              <b>{next < 0 ? 'כל פרקי המסע פתוחים' : `״${STORY[next]!.name}״, פרק ${next + 1} במסע`}</b>
              <small>{next < 0 ? 'ממשיכים מהתחנה שלך' : `נפתח ברמה ${STORY[next]!.heat}`}</small>
            </span>
            ‹
          </button>
          <HeatRadar events={heat.events} />
          <div className="hc__go">
            <button className="k-btn k-btn--primary" onClick={go('/trail')}>
              קרייזי פס
            </button>
            <button className="k-btn k-btn--secondary" onClick={go('/trail?t=levels')}>
              שביל הרמות
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
