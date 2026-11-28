import { dailySeed, localDay, type AnyGameModule } from '@krazy/game-sdk';
import type { SavedGame } from '@krazy/storage';
import { CategoryIllustration, formatClock, IconBack, IconCheck, ProgressBar } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { allDaily } from '../app/daily';
import { DAILY_DIFFICULTY, hebrewDate } from '../app/labels';
import { store } from '../app/store';
import { TabBar } from '../components/TabBar';
import { playPath } from '../session/challenge';

/** Every game's puzzle of the day, the once-a-day games first. */
export function Daily() {
  const navigate = useNavigate();
  const games = useMemo(() => allDaily(), []);
  const [saved, setSaved] = useState<Record<string, SavedGame | undefined>>({});

  useEffect(() => {
    let alive = true;
    void Promise.all(games.map(async (g) => [g.meta.id, await store.loadGame(dailySeed(g.meta.id, DAILY_DIFFICULTY))] as const)).then(
      (entries) => alive && setSaved(Object.fromEntries(entries)),
    );
    return () => {
      alive = false;
    };
  }, [games]);

  const done = games.filter((g) => saved[g.meta.id]?.solved).length;
  const open = (g: AnyGameModule) => navigate(playPath(g.meta.id, dailySeed(g.meta.id, DAILY_DIFFICULTY), DAILY_DIFFICULTY));

  const row = (g: AnyGameModule) => {
    const s = saved[g.meta.id];
    return (
      <button key={g.meta.id} className={`daily-row ${s?.solved ? 'is-done' : ''}`} onClick={() => open(g)}>
        <span className="daily-row__art">
          <CategoryIllustration category={g.meta.category} size={36} />
        </span>
        <span className="daily-row__body">
          <span className="daily-row__name">{g.meta.name}</span>
          <span className="daily-row__tag">{g.meta.tagline}</span>
        </span>
        <span className="daily-row__status">
          {s?.solved ? (
            <>
              <IconCheck size={15} /> {formatClock(s.elapsedMs)}
            </>
          ) : s ? (
            <>בתהליך · {formatClock(s.elapsedMs)}</>
          ) : (
            'חדש'
          )}
        </span>
      </button>
    );
  };

  const once = games.filter((g) => g.meta.daily);
  const more = games.filter((g) => !g.meta.daily);

  return (
    <div className="page page--tabs daily">
      <header className="daily__top">
        <button className="icon-btn" onClick={() => navigate('/')} aria-label="חזרה">
          <IconBack />
        </button>
        <div>
          <h1 className="daily__title">היומיים</h1>
          <p className="daily__date" data-day={localDay()}>
            {hebrewDate()}
          </p>
        </div>
        <span className="daily__count">
          {done}/{games.length}
        </span>
      </header>
      <ProgressBar value={games.length ? done / games.length : 0} label="כמה יומיים נפתרו היום" />
      <div className="daily__list">
        <h2 className="section__title">פעם ביום</h2>
        {once.map(row)}
        <h2 className="section__title">עוד אתגרים של היום</h2>
        {more.map(row)}
      </div>
      <TabBar />
    </div>
  );
}
