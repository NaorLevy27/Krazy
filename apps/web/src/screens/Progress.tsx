import { city as rules, CITY } from '@krazy/economy';
import { IconBack, IsoThumb, PrimaryButton } from '@krazy/ui';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { WalletStars } from '../components/WalletStars';
import { loadCity, useCity } from '../online/city';
import { opensAt } from '../world/cityText';

/** The way ahead: the town hall's levels, and what each one opens. */
export function Progress() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const { city } = useCity();
  useEffect(() => void loadCity(), []);
  const hall = city ? rules.levelOf(city, 'hall') : 1;
  const levels = CITY.buildings.hall.levels.length;
  const stats = [
    ['כוכבים שהרווחת', wallet.lifetime],
    ['שכונות', (city?.land ?? 0) + 1],
    ['עץ לשעה', city ? Math.round(rules.rateOf(city, 'mill') + rules.rateOf(city, 'mill2')) : 0],
    ['אבן לשעה', city ? Math.round(rules.rateOf(city, 'quarry') + rules.rateOf(city, 'quarry2')) : 0],
  ] as const;

  return (
    <div className="page venue">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <h1 className="shop__title">הדרך קדימה</h1>
        <WalletStars />
      </header>

      <div className="way__stats">
        {stats.map(([label, value]) => (
          <span key={label}>
            <b>{value}</b>
            <small>{label}</small>
          </span>
        ))}
      </div>

      <ol className="way">
        {Array.from({ length: levels }, (_, i) => i + 1).map((l) => (
          <li key={l} className={l < hall ? 'is-done' : l === hall ? 'is-now' : ''}>
            <i>{l < hall ? '✓' : l}</i>
            <span>
              <b>{l === hall ? 'העירייה שלך עכשיו' : `עירייה ברמה ${l}`}</b>
              <small>{opensAt(l).join(' · ')}</small>
            </span>
            {l === hall && <IsoThumb id="hall" size={56} level={l} />}
          </li>
        ))}
      </ol>

      <PrimaryButton block onClick={() => navigate('/world?build=hall')}>
        {hall < levels ? `מה צריך לרמה ${hall + 1}` : 'לבית העירייה'}
      </PrimaryButton>
    </div>
  );
}
