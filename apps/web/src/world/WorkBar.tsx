import { city as rules, CITY, type CityKind } from '@krazy/economy';
import { IconStar, PixelSign } from '@krazy/ui';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { useCity, useCityNow } from '../online/city';
import { brief, clock } from './cityText';

/** A building was picked on the map: its name and level, and what can be done with it, in one row at the thumb. */
export function WorkBar({ kind, onOpen, onCollect, onMove, onFlip }: { kind: CityKind; onOpen(): void; onCollect(): void; onMove(): void; onFlip(): void }) {
  const { city } = useCity();
  const { stars } = useWallet();
  const navigate = useNavigate();
  const now = useCityNow();
  if (!city) return null;
  const level = rules.levelOf(city, kind);
  const job = city.jobs.find((j) => j.target === kind);
  const price = rules.priceOf(kind, level + 1);
  const haul = rules.haulOf(city, kind, now);
  const ready = !!price && !rules.obstacles(city, kind, stars).length;
  return (
    <div className="picked" role="toolbar" aria-label={CITY.buildings[kind].name}>
      <p>
        {CITY.buildings[kind].name} <span>{level ? `(${CITY.buildings[kind].stages?.[level - 1] ?? `רמה ${level}`})` : ''}</span>
      </p>
      <div>
        <button onClick={onOpen}>
          <em aria-hidden="true">i</em>
          פרטים
        </button>
        {haul && haul.amount >= 1 && (
          <button className="is-gold" onClick={onCollect}>
            <PixelSign id={haul.resource} size={26} />
            לאסוף {brief(haul.amount)}
          </button>
        )}
        {job ? (
          <button onClick={onOpen}>
            <PixelSign id="clock" size={26} />
            {clock(job.end - now)}
          </button>
        ) : (
          price && (
            <button className={ready ? 'is-go' : ''} onClick={onOpen}>
              <em aria-hidden="true">⬆</em>
              <span>
                לשדרג <IconStar size={11} /> {price.stars}
              </span>
            </button>
          )
        )}
        {kind === 'museum' && level > 0 && (
          <button onClick={() => navigate('/museum')}>
            <em aria-hidden="true">🖼️</em>
            להיכנס
          </button>
        )}
        <button onClick={onMove}>
          <em aria-hidden="true">✥</em>
          להזיז
        </button>
        <button onClick={onFlip}>
          <em aria-hidden="true">⟲</em>
          לסובב
        </button>
      </div>
    </div>
  );
}
