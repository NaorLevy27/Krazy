import { city as rules, isCityKind } from '@krazy/economy';
import { IsoThumb, PixelSign } from '@krazy/ui';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { haulsNow, loadCity, useCity, useCityNow } from '../online/city';
import { brief, lasts, workName } from './cityText';

/** The city, from the home screen, in one line: what is waiting there, going up, or next. */
export function CityTeaser() {
  const { city } = useCity();
  const { stars } = useWallet();
  const navigate = useNavigate();
  const now = useCityNow(15_000);
  useEffect(() => void loadCity(), []);
  if (!city) return null;
  const goal = rules.nextGoal(city);
  const level = rules.nextLevel(city, goal);
  const job = [...city.jobs].sort((a, b) => a.end - b.end)[0];
  const hauls = haulsNow(city, now);
  const ready = !rules.obstacles(city, goal, stars).length;
  const shown = ready || !job ? { target: goal, level } : job;
  const p = rules.priceOf(goal, level);
  return (
    <button className={`hm__proj ${ready ? 'is-ready' : ''}`} onClick={() => navigate(ready ? `/world?build=${goal}` : '/world')}>
      <span className="hm__proj-art" aria-hidden="true">
        {isCityKind(shown.target) ? <IsoThumb id={shown.target} size={52} /> : <PixelSign id="land" size={36} />}
      </span>
      <span className="hm__proj-body">
        <small>{ready ? 'אפשר לבנות עכשיו' : job ? 'בונים בעיר' : 'הצעד הבא בעיר'}</small>
        <b>{workName(shown.target, shown.level)}</b>
        {hauls.length > 0 && (
          <span className="hm__haul" aria-label="מחכה לאיסוף">
            {hauls.map((h) => (
              <span key={h.kind}>
                <PixelSign id={h.resource} size={16} /> {brief(h.amount)}
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="hm__proj-go">{ready ? 'לבנות' : job ? lasts(job.end - now) : p && p.stars > stars ? `חסרים ${p.stars - stars} ★` : 'לעיר'}</span>
    </button>
  );
}
