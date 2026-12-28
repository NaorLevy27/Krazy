import { city as rules, type CityResource, type CityTarget } from '@krazy/economy';
import { PixelSign } from '@krazy/ui';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { WalletStars } from '../components/WalletStars';
import { useCity, useCityNow } from '../online/city';
import { brief, clock, num, RESOURCE, workName } from './cityText';

/** Stars, wood and stone, always in sight, each a bar that fills. A counter jumps when something comes in. */
export function ResourceBar({ onStore }: { onStore(): void }) {
  const { city } = useCity();
  return (
    <div className="res" aria-label="המשאבים שלך">
      <WalletStars />
      {(['wood', 'stone'] as const).map((r) => (
        <Counter key={r} resource={r} value={city?.[r] ?? 0} max={city ? rules.storageOf(city) : 0} onClick={onStore} />
      ))}
    </div>
  );
}

/** Who is free to build, and when the next one is. */
export function Builders({ onOpen }: { onOpen(target: CityTarget): void }) {
  const { city } = useCity();
  const now = useCityNow();
  if (!city) return null;
  const all = rules.workersOf(city);
  const free = Math.max(0, all - city.jobs.length);
  const job = [...city.jobs].sort((a, b) => a.end - b.end)[0];
  return (
    <button className={`crew ${free ? 'is-free' : ''}`} onClick={() => onOpen(job?.target ?? 'builders')} aria-label={`${free} פועלים פנויים מתוך ${all}`}>
      <PixelSign id="worker" size={26} />
      <b>
        {free}/{all}
      </b>
      <small>{job ? clock(job.end - now) : 'פנוי'}</small>
    </button>
  );
}

function Counter({ resource, value, max, onClick }: { resource: CityResource; value: number; max: number; onClick(): void }) {
  const was = useRef(value);
  const [up, setUp] = useState(0);
  useEffect(() => {
    if (value > was.current && was.current > 0) setUp((n) => n + 1);
    was.current = value;
  }, [value]);
  return (
    <button className={`res__one ${max && value >= max ? 'is-full' : ''}`} onClick={onClick} aria-label={`${num(value)} ${RESOURCE[resource]} מתוך ${num(max)}`}>
      <PixelSign id={resource} size={20} />
      <b key={up} className={up ? 'is-up' : ''}>
        {brief(value)}
      </b>
      <span className="res__room" aria-hidden="true">
        <span style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
      </span>
    </button>
  );
}

/** One line under the counters: what is being built, or what to aim for next. */
export function GoalStrip({ onOpen }: { onOpen(target: CityTarget): void }) {
  const { city, link } = useCity();
  const { stars } = useWallet();
  const navigate = useNavigate();
  const now = useCityNow();
  if (link === 'out')
    return (
      <button className="goal" onClick={() => navigate('/settings?s=account')}>
        <span>
          <b>כדי לבנות עיר צריך להתחבר</b>
          <small>העיר נשמרת בחשבון, ומחכה בכל טלפון</small>
        </span>
      </button>
    );
  if (!city)
    return (
      <p className="goal is-quiet">{link === 'loading' ? 'מתחברים לעיר…' : link === 'closed' ? 'העיר החדשה נפתחת בקרוב' : 'אין חיבור. העיר תחזור כשיהיה אינטרנט'}</p>
    );
  const workers = rules.workersOf(city);
  const job = [...city.jobs].sort((a, b) => a.end - b.end)[0];
  const busy = city.jobs.length >= workers;
  const goal = rules.nextGoal(city);
  const level = rules.nextLevel(city, goal);
  const no = rules.obstacles(city, goal, stars);
  const p = rules.priceOf(goal, level);
  const missing = p ? [no.includes('stars') && `${p.stars - stars} ★`, no.includes('wood') && `${brief(p.wood - city.wood)} עץ`, no.includes('stone') && `${brief(p.stone - city.stone)} אבן`].filter(Boolean) : [];
  const show = busy && job ? job.target : goal;
  return (
    <button className={`goal ${!busy && !no.length ? 'is-ready' : ''}`} onClick={() => onOpen(show)}>
      {busy && job ? (
        <span>
          <b>{workName(job.target, job.level)}</b>
          <span className="goal__bar">
            <span style={{ width: `${Math.min(100, ((now - job.start) / Math.max(1, job.end - job.start)) * 100)}%` }} />
          </span>
        </span>
      ) : (
        <span>
          <small>הצעד הבא</small>
          <b>{workName(goal, level)}</b>
        </span>
      )}
      <em>{busy && job ? clock(job.end - now) : link === 'offline' ? 'אין חיבור' : no.length ? (missing.length ? `חסר ${missing.join(' · ')}` : 'לפרטים') : 'מוכן!'}</em>
    </button>
  );
}
