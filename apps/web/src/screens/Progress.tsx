import { collectionStatus, ITEMS, JOURNEY, JOURNEY_CHAPTERS, MAX_LEVEL } from '@krazy/economy';
import { IconBack, PrimaryButton } from '@krazy/ui';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { WalletStars } from '../components/WalletStars';

/** The journey: chapter by chapter, the projects built, the one going up now, and what comes next. */
export function Progress() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const j = wallet.journey;
  const story = ITEMS.filter((i) => !i.flat);
  const built = story.filter((i) => wallet.owned.has(i.id)).length;
  const levels = [...wallet.levels.values()];
  const upgraded = levels.filter((l) => l >= 2).length;
  const golden = levels.filter((l) => l >= MAX_LEVEL).length;
  const cols = useMemo(() => collectionStatus(wallet.owned, wallet.bonusIds), [wallet.owned, wallet.bonusIds]);
  const colsDone = cols.filter((c) => c.done).length;

  const stats = [
    ['⭐', 'כוכבים שהרווחת', String(wallet.lifetime)],
    ['🏗️', 'הושקעו בפרויקטים', String(wallet.investedAll)],
    ['🏠', 'בניינים בעיר', `${built}/${story.length}`],
    ['⬆️', 'משודרגים', String(upgraded)],
    ['✨', 'בשלב זהב', String(golden)],
    ['📚', 'אוספים שלמים', `${colsDone}/${cols.length}`],
  ] as const;

  return (
    <div className="page venue">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <h1 className="shop__title">המסע</h1>
        <WalletStars />
      </header>

      <section className="prog__level">
        <span className="prog__badge">{j.chapterNo}</span>
        <div>
          <b>
            פרק {j.chapterNo} מתוך {j.chapters}: {j.chapter.name}
          </b>
          <span className="prog__bar">
            <span style={{ width: `${Math.round((j.done.size / JOURNEY.length) * 100)}%` }} />
          </span>
          <small>
            {j.done.size} מתוך {JOURNEY.length} פרויקטים בנויים. {j.chapter.tagline}.
          </small>
        </div>
      </section>

      <section className="prog__goal">
        <small>{j.active ? `בונים עכשיו · פרויקט ${j.step} מתוך ${j.steps}` : 'המסע הושלם'}</small>
        <b>{j.active ? `${j.active.title}: ${j.invested}/${j.active.cost} ★` : 'כל הפרויקטים בנויים, והעיר שלמה 🎉'}</b>
        {j.active && (
          <PrimaryButton block onClick={() => navigate('/world?project=1')}>
            {j.ready ? 'לחנוך ✂️' : 'להשקיע כוכבים'}
          </PrimaryButton>
        )}
      </section>

      {JOURNEY_CHAPTERS.map((c, ci) => (
        <section key={c.id} className="prog__road">
          <h3 className="shop-kind__name">
            פרק {ci + 1} · {c.name}
          </h3>
          <ol>
            {JOURNEY.filter((p) => p.chapter === c.id).map((p) => {
              const done = j.done.has(p.id);
              const now = j.active?.id === p.id;
              return (
                <li key={p.id} className={done ? 'is-done' : now ? 'is-now' : ''}>
                  <span>{done ? '✓' : now ? '🏗️' : '·'}</span>
                  {p.title}
                  <small>{done ? 'נבנה' : now ? `${j.invested}/${p.cost} ★` : `${p.cost} ★`}</small>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <div className="prog__stats">
        {stats.map(([icon, label, value]) => (
          <div key={label} className="prog__stat">
            <span aria-hidden="true">{icon}</span>
            <b>{value}</b>
            <small>{label}</small>
          </div>
        ))}
      </div>

      <p className="house__note">כוכבים שהושקעו נשארים בפרויקט. אין מה להפסיד: אפשר להשקיע מעט בכל פעם.</p>
    </div>
  );
}
