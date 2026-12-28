import { useRail } from '../components/useRail';
import { CIVIC_ITEMS, PRIZE_ITEMS, type AchievementStatus } from '@krazy/economy';
import { formatClock, IconBack, IsoThumb } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadAchievements } from '../app/achievements';
import { registry } from '../app/games';
import { gx } from '../app/settings';
import { useWallet } from '../app/wallet';
import { WalletStars } from '../components/WalletStars';
import { NpcLine } from '../world/NpcLine';
import { CollectionsHall } from '../world/CollectionsHall';

type Hall = 'trophies' | 'records' | 'collections';

/** The museum: what she has done in the puzzles, on display. */
export function Museum() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const [hall, setHall] = useState<Hall>('trophies');
  const [ach, setAch] = useState<AchievementStatus[]>([]);
  useEffect(() => void loadAchievements().then(setAch), [wallet.results.length]);

  const records = useMemo(() => {
    return registry
      .list()
      .map((g) => {
        const mine = wallet.results.filter((r) => r.gameId === g.meta.id && r.result.solved);
        const best = mine.reduce<number | null>((b, r) => (b === null || r.result.timeMs < b ? r.result.timeMs : b), null);
        return { game: g, solved: mine.length, best, stars: mine.reduce((n, r) => n + (r.stars ?? 0), 0) };
      })
      .sort((a, b) => b.solved - a.solved);
  }, [wallet.results]);

  const special = [...PRIZE_ITEMS, ...CIVIC_ITEMS].filter((i) => wallet.owned.has(i.id));
  const done = ach.filter((a) => a.done).length;

  const rail = useRail<HTMLElement>(hall);
  return (
    <div className="page venue">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <h1 className="shop__title">המוזיאון</h1>
        <WalletStars />
      </header>
      <NpcLine who="leo" text={gx(done === 0 ? 'הקירות עוד ריקים. ההישג הראשון ייתלה כאן.' : `${done === 1 ? 'הישג אחד כבר תלוי' : `${done} הישגים כבר תלויים`} על הקירות. [בואי|בוא] נראה מה עוד חסר.`)} />
      <nav {...rail} className="shop-tabs" role="tablist" aria-label="אולמות">
        {(
          [
            ['trophies', 'אולם ההישגים'],
            ['records', 'שיאים'],
            ['collections', 'אוספים'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={hall === id} className={hall === id ? 'is-on' : ''} onClick={() => setHall(id)}>
            {label}
          </button>
        ))}
      </nav>

      {hall === 'trophies' && (
        <div className="museum__wall">
          {ach.map((a) => (
            <div key={a.achievement.id} className={`museum__frame ${a.done ? 'is-on' : ''}`}>
              <span className="museum__icon">{a.done ? a.achievement.icon : '?'}</span>
              <b>{a.done ? gx(a.achievement.name) : 'עוד לא'}</b>
              <small>{a.achievement.description}</small>
            </div>
          ))}
        </div>
      )}

      {hall === 'records' && (
        <div className="venue__list">
          {records.map((r) => (
            <div key={r.game.meta.id} className="venue__row is-static">
              <span className="museum__count">{r.solved}</span>
              <span>
                <b>{r.game.meta.name}</b>
                <small>{r.solved ? `השיא: ${r.best !== null ? formatClock(r.best) : '—'} · ${r.stars} ★ בסך הכול` : 'עוד לא נפתר'}</small>
              </span>
            </div>
          ))}
        </div>
      )}

      {hall === 'collections' && (
        <>
          <CollectionsHall />
          {special.length > 0 && (
            <section className="museum__special">
              <h3 className="shop-kind__name">בתצוגה מיוחדת</h3>
              <div className="wheel__prize-row">
                {special.map((i) => (
                  <span key={i.id} className="wheel__prize is-won">
                    <IsoThumb id={i.id} size={52} />
                    <small>{i.name}</small>
                  </span>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
