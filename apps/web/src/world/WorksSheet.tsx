import { city as rules, CITY, CITY_KINDS, tierOf, type CityKind, type CityTarget } from '@krazy/economy';
import { IconStar, IsoThumb, PixelSign } from '@krazy/ui';
import { useState } from 'react';
import { useWallet } from '../app/wallet';
import { useCity } from '../online/city';
import { targetName } from './cityText';

const ORDER = { ready: 0, available: 0, active: 1, building: 2, locked: 3 } as const;
const SAY = { ready: 'לשדרג', available: 'לבנות', active: '', building: 'בעבודה', locked: '' } as const;

/** The city's buildings: what can go up now, and what already stands. */
export function WorksSheet({ onPick }: { onPick(target: CityTarget): void }) {
  const { city } = useCity();
  const { stars } = useWallet();
  const list = CITY_KINDS.map((k) => ({ k, level: city ? rules.levelOf(city, k) : 0, status: city ? rules.statusOf(city, k, stars) : ('locked' as const) }));
  // Of several alike, only the next one.
  const fresh = list.filter((x, i) => !x.level && !list.slice(0, i).some((y) => !y.level && (CITY.buildings[y.k].like ?? y.k) === (CITY.buildings[x.k].like ?? x.k)));
  const [tab, setTab] = useState<'new' | 'up'>(() => (fresh.some((x) => x.status === 'available') ? 'new' : 'up'));
  if (!city) return null;
  const hall = rules.levelOf(city, 'hall');
  // Of the closed ones, those the next town hall opens; the rest are only counted.
  const soon = (k: CityKind) => CITY.buildings[k].levels[0]!.hall <= hall + 1;
  const shown = (tab === 'new' ? fresh.filter((x) => soon(x.k)) : list.filter((x) => x.level)).sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  const later = fresh.filter((x) => !soon(x.k)).length;
  const land = rules.priceOf('land', city.land + 1)!;
  return (
    <div className="works">
      <h2 className="store-sheet__title">מבני העיר</h2>
      <div className="works__tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'new'} onClick={() => setTab('new')}>
          לבנות
        </button>
        <button role="tab" aria-selected={tab === 'up'} onClick={() => setTab('up')}>
          לשדרג
        </button>
      </div>
      <div className="works__grid">
        {shown.map(({ k, level, status }) => {
          const p = rules.priceOf(k, level + 1);
          return (
            <button key={k} className={`works__item is-${status}`} onClick={() => onPick(k)}>
              <IsoThumb id={k} size={62} level={tierOf(k, Math.max(1, level))} />
              <b>{CITY.buildings[k].name}</b>
              {status === 'locked' ? (
                <small>🔒 עירייה {CITY.buildings[k].levels[0]!.hall}</small>
              ) : (
                <small>
                  {level > 0 && `רמה ${level} `}
                  {status === 'building' ? SAY.building : p ? (
                    <span className={stars >= p.stars ? 'is-ok' : ''}>
                      <IconStar size={11} /> {p.stars}
                    </span>
                  ) : (
                    '✨'
                  )}
                </small>
              )}
            </button>
          );
        })}
        {tab === 'new' && (
          <button className={`works__item is-${land.hall > hall ? 'locked' : 'available'}`} onClick={() => onPick('land')}>
            <PixelSign id="land" size={50} />
            <b>{targetName('land', city.land + 1)}</b>
            <small>
              {land.hall > hall ? (
                `🔒 עירייה ${land.hall}`
              ) : (
                <span className={stars >= land.stars ? 'is-ok' : ''}>
                  <IconStar size={11} /> {land.stars}
                </span>
              )}
            </small>
          </button>
        )}
      </div>
      {tab === 'new' && later > 0 && <p className="works__later">ועוד {later} מבנים נפתחים כשהעירייה גדלה</p>}
    </div>
  );
}
