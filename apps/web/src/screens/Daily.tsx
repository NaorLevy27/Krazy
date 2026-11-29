import { dailySeed, localDay, type AnyGameModule } from '@krazy/game-sdk';
import type { SavedGame } from '@krazy/storage';
import { CategoryIllustration, formatClock, IconBack, IconCheck, ProgressBar } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DAILY_BONUS } from '@krazy/economy';
import { allDaily, dailyGames } from '../app/daily';
import { DAILY_DIFFICULTY, hebrewDate } from '../app/labels';
import { store } from '../app/store';
import { TabBar } from '../components/TabBar';
import { Tour } from '../components/Tour';
import { HelpButton } from '../components/HelpButton';
import { DAILY_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { playPath } from '../session/challenge';

/**
 * The day's challenge first: three games (the same for everyone) that together earn a bonus.
 * Every other game's puzzle of the day follows, as extras that don't count towards it.
 */
export function Daily() {
  const navigate = useNavigate();
  const tour = useTour('daily');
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

  const main = useMemo(() => dailyGames(), []);
  const extras = games.filter((g) => !main.some((m) => m.meta.id === g.meta.id));
  const done = main.filter((g) => saved[g.meta.id]?.solved).length;
  const extraDone = extras.filter((g) => saved[g.meta.id]?.solved).length;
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
        <span className="head-end">
          <HelpButton onClick={tour.start} />
          <span className="daily__count">
            {done}/{main.length}
          </span>
        </span>
      </header>
      <ProgressBar value={main.length ? done / main.length : 0} label="כמה מהאתגר היומי נפתר" />
      <div className="daily__list">
        <h2 className="section__title">האתגר של היום</h2>
        <p className="daily__explain">
          {done === main.length
            ? `סיימת את שלושתם! קיבלת בונוס של ${DAILY_BONUS} ★. מחר יש שלושה חדשים`
            : `שלושה משחקים, אותם לכולם היום. פותרים את שלושתם ומקבלים בונוס של ${DAILY_BONUS} ★`}
        </p>
        {main.map(row)}
        <h2 className="section__title">
          עוד משחקים של היום <small className="daily__extra">רשות · {extraDone}/{extras.length}</small>
        </h2>
        <p className="daily__explain">לכל משחק יש גם פאזל יומי משלו. הם לא חלק מהאתגר, אבל נותנים כוכבים כרגיל</p>
        {extras.map(row)}
      </div>
      <TabBar />
      <Tour open={tour.open} steps={DAILY_TOUR} onClose={tour.close} />
    </div>
  );
}
