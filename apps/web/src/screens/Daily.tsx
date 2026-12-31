import { COINS_PER_STAR } from '@krazy/economy';
import { coinsText } from '../components/Coin';
import { localDay, type AnyGameModule, type Difficulty } from '@krazy/game-sdk';
import type { SavedGame } from '@krazy/storage';
import { dateOf, useToday } from '../app/useToday';
import { wasWon } from '../session/stages';
import { recordAt, recordText, useRecords } from '../app/records';
import { GhostRow } from '../components/Ghost';
import { GameIcon } from '../components/GameIcon';
import { formatClock, IconBack, IconCheck, ProgressBar } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { allDaily, dailyGames } from '../app/daily';
import { DIFFICULTY_LABEL, hebrewDate } from '../app/labels';
import { bonusAt, DAILY_LEVELS, dailyPick, useDailyLevel, type DailyLevel } from '../app/dailyLevel';
import { store } from '../app/store';
import { TabBar } from '../components/TabBar';
import { Tour } from '../components/Tour';
import { Days } from '../components/Days';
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
  const today = useToday();
  const [level, setLevel] = useDailyLevel();
  const games = useMemo(() => allDaily(), []);
  const [saved, setSaved] = useState<Record<string, SavedGame | undefined>>({});

  useEffect(() => {
    let alive = true;
    void Promise.all(games.map(async (g) => [g.meta.id, (await dailyPick(g.meta.id, dateOf(today), level)).saved] as const)).then(
      (entries) => alive && setSaved(Object.fromEntries(entries)),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, today, level]);

  // How far each level is, so one can go on to the other.
  const [at, setAt] = useState<Record<number, number>>({});
  useEffect(() => {
    let alive = true;
    const three = dailyGames(dateOf(today));
    void Promise.all(DAILY_LEVELS.map(async (d) => [d, (await Promise.all(three.map((g) => dailyPick(g.meta.id, dateOf(today), d)))).filter((p) => p.saved && wasWon(p.saved)).length] as const)).then((all) => alive && setAt(Object.fromEntries(all)));
    return () => {
      alive = false;
    };
  }, [today]);
  const main = useMemo(() => dailyGames(dateOf(today)), [today]);
  const won = (g: AnyGameModule) => Boolean(saved[g.meta.id] && wasWon(saved[g.meta.id]!));
  const extras = games.filter((g) => !main.some((m) => m.meta.id === g.meta.id));
  const done = main.filter(won).length, other = level === 3 ? 2 : 3, coins = (d: DailyLevel) => coinsText(bonusAt(d) * COINS_PER_STAR);
  const extraDone = extras.filter(won).length;
  const lost = main.some((g) => saved[g.meta.id]?.solved && !won(g));
  const open = (g: AnyGameModule) => void dailyPick(g.meta.id, dateOf(today), level).then((p) => navigate(p.path));

  // The extras are folded until asked for, and stay as they were left.
  const [more, setMore] = useState(() => sessionStorage.getItem('krazy.daily.more') === '1');
  const toggleMore = () => {
    sessionStorage.setItem('krazy.daily.more', more ? '0' : '1');
    setMore(!more);
  };

  const records = useRecords(), best = (g: AnyGameModule) => recordAt(records, g.meta.id, (saved[g.meta.id]?.difficulty as Difficulty | undefined) ?? level);
  const row = (g: AnyGameModule) => {
    const s = saved[g.meta.id];
    return (
      <button key={g.meta.id} className={`daily-row ${won(g) ? 'is-done' : s?.solved ? 'is-lost' : ''}`} onClick={() => open(g)}>
        <span className="daily-row__art">
          <GameIcon id={g.meta.id} size={38} />
        </span>
        <span className="daily-row__body">
          <span className="daily-row__name">{g.meta.name}</span>
          <span className="daily-row__tag">{best(g) ? <b className="daily-row__best">🏁 השיא: {recordText(best(g)!.result)}</b> : g.meta.tagline}</span>
        </span>
        <span className="daily-row__status">
          {s?.solved && !won(g) ? (
            'הפעם לא'
          ) : s?.solved ? (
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
          <h1 className="daily__title">האתגר היומי</h1>
          <p className="daily__date" data-day={localDay()}>
            {hebrewDate()}
          </p>
          <Days />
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
        <h2 className="section__title">שלושת המשחקים של היום</h2>
        <p className="daily__explain">
          {done === main.length
            ? `סיימת את שלושתם! קיבלת בונוס של ${coins(level)} 🪙`
            : lost
              ? 'אחד מהשלושה לא הסתדר, אז אין בונוס על הרמה הזו היום. המטבעות על כל פתרון נשארים'
              : `פותרים את שלושתם ומקבלים בונוס של ${coins(level)} 🪙`}
        </p>
        <div className="fr-tabs daily__levels" role="radiogroup" aria-label="רמת המשחקים של היום">
          {DAILY_LEVELS.map((d) => (
            <button key={d} role="radio" aria-checked={level === d} className={level === d ? 'is-on' : ''} onClick={() => setLevel(d)}>
              {DIFFICULTY_LABEL[d]}
              <small>
                {at[d] === main.length ? '✓ הושלם' : `${at[d] ?? 0}/${main.length} · ${coins(d)} 🪙`}
              </small>
            </button>
          ))}
        </div>
        {done === main.length && (at[other] ?? 0) < main.length && (
          <button className="k-btn k-btn--primary daily__next" onClick={() => setLevel(other)}>
            {other === 3 ? 'עכשיו מאתגר' : 'יש גם רגוע'}: עוד {coins(other)} 🪙
          </button>
        )}
        <GhostRow />
        {main.map(row)}
        <h2 className="section__title">
          <button className="daily__more" aria-expanded={more} aria-controls="daily-extras" onClick={toggleMore}>
            <span>
              עוד משחקים להיום <small className="daily__extra">רשות · {extraDone}/{extras.length}</small>
            </span>
            <span className="guide__chev" aria-hidden="true">
              ‹
            </span>
          </button>
        </h2>
        {more && (
          <div id="daily-extras" className="daily__extras">
            <p className="daily__explain">לכל משחק יש גם פאזל יומי משלו. הם לא חלק מהאתגר, אבל נותנים מטבעות כרגיל</p>
            {extras.map(row)}
          </div>
        )}
      </div>
      <TabBar />
      <Tour open={tour.open} steps={DAILY_TOUR} onClose={tour.close} />
    </div>
  );
}
