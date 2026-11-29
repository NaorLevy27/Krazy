import { CIVIC_ITEMS, collectionStatus, FINALE, ITEMS, MAX_LEVEL, nextPrestigeLevel, prestigeRank, xpForLevel } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { gx } from '../app/settings';
import { useWallet } from '../app/wallet';
import { WalletStars } from '../components/WalletStars';

/** Seen through the observatory's telescope: how far the city has come, and what is next. */
export function Progress() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const { city } = wallet;
  const story = ITEMS.filter((i) => !i.flat);
  const built = story.filter((i) => wallet.owned.has(i.id)).length;
  const levels = [...wallet.levels.values()];
  const upgraded = levels.filter((l) => l >= 2).length;
  const golden = levels.filter((l) => l >= MAX_LEVEL).length;
  const cols = useMemo(() => collectionStatus(wallet.owned, wallet.bonusIds), [wallet.owned, wallet.bonusIds]);
  const colsDone = cols.filter((c) => c.done).length;
  const quests = [...wallet.bonusIds].filter((id) => id.startsWith('quest:')).length;
  const rank = prestigeRank(city.level);

  // The one goal worth naming now: the next city building, the finale, or the nearest collection.
  const goal = useMemo(() => {
    const civic = CIVIC_ITEMS.find((i) => !wallet.owned.has(i.id));
    if (civic && civic.minLevel! > city.level) return `ברמה ${civic.minLevel} ייפתח ${civic.name}`;
    if (civic) return `${civic.name} כבר פתוח בחנות, ב־${civic.price} ★`;
    if (!wallet.owned.has(FINALE)) return 'לבנות את הבית על הגבעה ולהשלים את העולם';
    const near = cols.filter((c) => !c.done).sort((a, b) => b.have.size / b.collection.pieces.length - a.have.size / a.collection.pieces.length)[0];
    if (near) return `להשלים את האוסף "${near.collection.name}": ${near.have.size} מתוך ${near.collection.pieces.length}`;
    return `כוכב יוקרה נוסף ברמה ${nextPrestigeLevel(city.level)}`;
  }, [wallet.owned, city.level, cols]);

  const stats = [
    ['🏠', 'בניינים בעיר', `${built}/${story.length}`],
    ['⬆️', 'בניינים משודרגים', String(upgraded)],
    ['✨', 'בשלב זהב', String(golden)],
    ['🗺️', 'רובעים פתוחים', String(wallet.open.size)],
    ['📚', 'אוספים שלמים', `${colsDone}/${cols.length}`],
    ['📜', 'משימות שהושלמו', String(quests)],
  ] as const;

  return (
    <div className="page venue">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <h1 className="shop__title">ההתקדמות של העיר</h1>
        <WalletStars />
      </header>

      <section className="prog__level">
        <span className="prog__badge">
          {city.level}
          {rank > 0 && <i aria-label={`${rank} כוכבי יוקרה`}>{'★'.repeat(Math.min(rank, 5))}</i>}
        </span>
        <div>
          <b>רמת העיר {city.level}</b>
          <span className="prog__bar">
            <span style={{ width: `${Math.round(city.progress * 100)}%` }} />
          </span>
          <small>
            עוד {city.to - city.xp} נקודות לרמה {city.level + 1}. כל כוכב שנכנס לעיר שווה נקודה, וכל משימה או אוסף שהושלמו עוד 20.
          </small>
        </div>
      </section>

      <section className="prog__goal">
        <small>המטרה הבאה</small>
        <b>{goal}</b>
      </section>

      <div className="prog__stats">
        {stats.map(([icon, label, value]) => (
          <div key={label} className="prog__stat">
            <span aria-hidden="true">{icon}</span>
            <b>{value}</b>
            <small>{label}</small>
          </div>
        ))}
      </div>

      <section className="prog__road">
        <h3 className="shop-kind__name">מה נפתח בדרך</h3>
        <ol>
          {[...CIVIC_ITEMS.map((i) => ({ level: i.minLevel!, text: i.name })), { level: 10, text: gx('כוכב יוקרה ראשון וערכת הצבע "זהב"') }].map((m) => (
            <li key={m.text} className={city.level >= m.level ? 'is-done' : ''}>
              <span>רמה {m.level}</span>
              {m.text}
              <small>{city.level >= m.level ? 'נפתח ✓' : `${xpForLevel(m.level) - city.xp} נקודות`}</small>
            </li>
          ))}
        </ol>
      </section>

      <p className="house__note">כוכבי יוקרה לא מוחקים כלום: העיר, הבניינים וההישגים נשארים בדיוק כמו שהם.</p>
    </div>
  );
}
