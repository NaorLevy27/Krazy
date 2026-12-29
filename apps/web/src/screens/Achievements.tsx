import { COINS_PER_STAR } from '@krazy/economy';
import { Coins } from '../components/Coin';
import type { AchievementStatus } from '@krazy/economy';
import { achievementStars } from '@krazy/economy';
import { IconBack, ProgressBar } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadAchievements } from '../app/achievements';
import { TabBar } from '../components/TabBar';
import { gx } from '../app/settings';
import { Tour } from '../components/Tour';
import { HelpButton } from '../components/HelpButton';
import { ACHIEVEMENTS_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';

export function Achievements() {
  const navigate = useNavigate();
  const tour = useTour('achievements');
  const [list, setList] = useState<AchievementStatus[]>([]);
  useEffect(() => {
    void loadAchievements().then(setList);
  }, []);
  const done = list.filter((a) => a.done).length;
  // Unlocked first, then the closest to unlocking.
  const sorted = [...list].sort((a, b) => Number(b.done) - Number(a.done) || b.value / b.achievement.goal - a.value / a.achievement.goal);

  return (
    <div className="page page--tabs ach">
      <header className="daily__top">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <div>
          <h1 className="daily__title">הישגים</h1>
          <p className="daily__date">מה כבר עשית בעולם הקטן</p>
        </div>
        <span className="head-end">
          <HelpButton onClick={tour.start} />
          <span className="daily__count">
            {done}/{list.length}
          </span>
        </span>
      </header>
      <div className="ach__grid">
        {sorted.map(({ achievement: a, value, done: on }) => (
          <div key={a.id} className={`ach__item ${on ? 'is-on' : ''}`}>
            <span className="ach__icon" aria-hidden="true">
              {a.icon}
            </span>
            <strong>{gx(a.name)}</strong>
            <span className="ach__desc">{a.description}</span>
            {!on && a.goal > 1 && <ProgressBar value={value / a.goal} label={`${value} מתוך ${a.goal}`} />}
            <span className={`ach__stars ${on ? 'is-paid' : ''}`}>{!achievementStars(a.id) ? 'הישג של העיר' : on ? <>קיבלת <Coins n={achievementStars(a.id) * COINS_PER_STAR} /></> : <Coins n={achievementStars(a.id) * COINS_PER_STAR} sign="+" />}</span>
          </div>
        ))}
      </div>
      <TabBar />
      <Tour open={tour.open} steps={ACHIEVEMENTS_TOUR} onClose={tour.close} />
    </div>
  );
}
