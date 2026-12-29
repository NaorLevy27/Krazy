import { COINS_PER_STAR, heatByCategory, heatLevel, HEAT_ICON, HEAT_TITLES, type HeatEvent } from '@krazy/economy';
import type { GameCategory } from '@krazy/game-sdk';
import { useEffect, useState } from 'react';
import { mayOpen } from '../app/places';
import { CATEGORY_LABEL } from '../app/labels';
import { useWallet } from '../app/wallet';
import { Coins } from './Coin';
import { Confetti } from './Confetti';

export const heatNumber = (n: number) => n.toLocaleString('he-IL');

/** The way to the next level. With `from`, it fills up from there once `play` is on. */
export function HeatBar({ total, from, play = true }: { total: number; from?: number; play?: boolean }) {
  const [shown, setShown] = useState(from ?? total);
  useEffect(() => {
    if (!play) return;
    const t = window.setTimeout(() => setShown(total), from === undefined ? 0 : 700);
    return () => window.clearTimeout(t);
  }, [total, from, play]);
  const l = heatLevel(total);
  // A level passed in one go starts from empty: the bar shows the way that is left.
  const part = Math.max(0, Math.min(1, l.to === null ? 1 : (shown - l.from) / (l.to - l.from)));
  return (
    <span className="heat-bar" role="img" aria-label={l.to === null ? 'הרמה הכי גבוהה' : `עוד ${heatNumber(l.to - total)} חריפות לרמה ${l.level + 1}`}>
      <span style={{ transform: `scaleX(${part})` }} />
    </span>
  );
}

const WHY: Partial<Record<HeatEvent['why'], string>> = { stage: 'פתרון ראשון', daily: 'יומי', repeat: 'כבר נפתר', faded: 'עוד מאותו משחק' };

/** What a finished game added, how it came to that, and the bar filling up. */
export function HeatGain({ event, total, open }: { event: HeatEvent; total: number; open: boolean }) {
  const l = heatLevel(total);
  const before = heatLevel(total - event.points).level;
  const own = event.points - (event.streak ?? 0);
  const parts = [`${event.base} רמה`, ...(event.perf !== 1 ? [`× ${event.perf} ביצוע`] : []), ...(event.times !== 1 ? [`× ${event.times} ${WHY[event.why] ?? ''}`] : []), ...(event.streak ? [`+ ${event.streak} רצף`] : [])];
  return (
    <section className="heat-gain" aria-label={`${event.points} חריפות נוספו`}>
      <p className="heat-gain__top">
        <b>
          <bdi dir="ltr">+{event.points}</bdi> {HEAT_ICON}
        </b>
        <span className={l.level > before ? 'is-up' : ''}>
          {l.level > before ? 'עלית ל' : ''}רמה {l.level} · {l.title}
        </span>
      </p>
      <HeatBar total={total} from={total - event.points} play={open} />
      <p className="heat-gain__how">
        {parts.length > 1 ? `${parts.join(' ')} = ${event.points}` : `לפי הרמה`}
        {event.capped && own < 300 ? ' · אחרי 300 ביום מקבלים עשירית' : ''}
      </p>
    </section>
  );
}

const ORDER: readonly GameCategory[] = ['words', 'logic', 'numbers', 'geography', 'spatial', 'memory', 'challenges'];

/** Heat by category. The rim is the player's own best, so the shape is about balance and not about size. */
export function HeatRadar({ events }: { events: readonly HeatEvent[] }) {
  const by = heatByCategory(events);
  const top = Math.max(1, ...ORDER.map((c) => by[c] ?? 0));
  const best = ORDER.reduce((a, c) => ((by[c] ?? 0) > (by[a] ?? 0) ? c : a));
  const R = 62;
  const at = (i: number, r: number) => {
    const a = (i / ORDER.length) * 2 * Math.PI - Math.PI / 2;
    return [r * Math.cos(a), r * Math.sin(a)] as const;
  };
  const ring = (r: number) => ORDER.map((_, i) => at(i, r).map((n) => n.toFixed(1)).join()).join(' ');
  return (
    <section className="heat-radar" aria-label="חריפות לפי קטגוריה">
      <div className="heat-radar__map">
      <svg viewBox="-138 -88 276 176" role="img" aria-label={ORDER.map((c) => `${CATEGORY_LABEL[c]} ${by[c] ?? 0}`).join(', ')}>
        {[R / 3, (2 * R) / 3, R].map((r) => (
          <polygon key={r} points={ring(r)} className="heat-radar__ring" />
        ))}
        {ORDER.map((c, i) => (
          <line key={c} x2={at(i, R)[0]} y2={at(i, R)[1]} className="heat-radar__ring" />
        ))}
        <polygon points={ORDER.map((c, i) => at(i, Math.max(3, Math.sqrt((by[c] ?? 0) / top) * R)).map((n) => n.toFixed(1)).join()).join(' ')} className="heat-radar__shape" />
      </svg>
      {/* Plain text over the drawing: Safari breaks Hebrew words apart inside an SVG text of several lines. */}
      {ORDER.map((c, i) => {
        const [x, y] = at(i, R + 11);
        const side = Math.abs(x) < 8 ? 'is-mid' : x > 0 ? 'is-right' : 'is-left';
        return (
          <span key={c} aria-hidden="true" className={`heat-radar__label ${side} ${c === best && by[c] ? 'is-best' : ''}`} style={{ left: `${((x + 138) / 276) * 100}%`, top: `${((y + (y < -50 ? -4 : y > 50 ? 4 : 0) + 88) / 176) * 100}%` }}>
            <b>{CATEGORY_LABEL[c]}</b>
            <small>{heatNumber(by[c] ?? 0)}</small>
          </span>
        );
      })}
      </div>
      <p>{by[best] ? <>הקטגוריה החזקה שלך: <b>{CATEGORY_LABEL[best]}</b></> : 'כל משחק שמסיימים מחמם את הקטגוריה שלו.'}</p>
    </section>
  );
}

/** A new level, once: the title and the small present. */
export function LevelUpCard() {
  const { levelUp, celebrated, heat } = useWallet();
  // The coins are in already: with the visit's one window used up, the bar at home tells it.
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!levelUp || show) return;
    if (mayOpen()) setShow(true);
    else celebrated();
  }, [levelUp, show, celebrated]);
  if (!levelUp || !show) return null;
  const l = heatLevel(heat.total);
  const next = HEAT_TITLES[l.rank];
  return (
    <div className="heat-up" role="alertdialog" aria-modal="true" aria-label={`רמה ${l.level}, ${l.title}`}>
      <Confetti pieces={24} balloons={0} />
      <div className="heat-up__card">
        <span className="heat-up__icon" aria-hidden="true">
          {HEAT_ICON}
        </span>
        <p>{levelUp.past ? 'חדש: חריפות, הרמה האישית שלך' : `רמה ${l.level}, ותואר חדש`}</p>
        <h2>{l.title}!</h2>
        <p>{levelUp.past ? `כל מה ששיחקת עד היום כבר נספר: ${heatNumber(heat.total)} חריפות, רמה ${l.level}. היא רק עולה, ולא מוציאים אותה.` : `${heatNumber(heat.total)} חריפות.${next ? ` התואר הבא, ״${next.title}״, ברמה ${next.level}.` : ' אין גבוה מזה.'}`}</p>
        <p className="heat-up__gift">
          מתנה: <Coins n={levelUp.stars * COINS_PER_STAR} sign="+" size={18} />
        </p>
        <button className="k-btn k-btn--primary" onClick={celebrated} autoFocus>
          יאללה, ממשיכים
        </button>
      </div>
    </div>
  );
}
