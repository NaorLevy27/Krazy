import { dailySeed, randomSeed, type AnyGameModule, type GameCategory } from '@krazy/game-sdk';
import { streak, type SavedGame } from '@krazy/storage';
import {
  CategoryCard,
  CategoryIllustration,
  CurrencyIndicator,
  DecorativePattern,
  formatClock,
  GameCard,
  Heart,
  IconCheck,
  IconPlay,
  PlayerHeader,
  PrimaryButton,
  ProgressBar,
  RewardIllustration,
  SecondaryButton,
  Sparkle,
  SudokuIllustration,
} from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { registry } from '../app/games';
import { dailyGames } from '../app/daily';
import { CATEGORY_LABEL, DAILY_DIFFICULTY, DIFFICULTY_LABEL, hebrewDate } from '../app/labels';
import { greeting, PLAYER_NAME } from '../app/personal';
import { DAILY_BONUS } from '@krazy/economy';
import { useWallet } from '../app/wallet';
import { store } from '../app/store';
import { TabBar } from '../components/TabBar';
import { playPath } from '../session/challenge';

type DailyStatus = { kind: 'new' } | { kind: 'playing'; ms: number } | { kind: 'solved'; ms: number };


const CATEGORIES: GameCategory[] = ['logic', 'spatial', 'words', 'numbers', 'memory'];

function statusOf(saved: SavedGame | undefined): DailyStatus {
  if (!saved) return { kind: 'new' };
  return saved.solved ? { kind: 'solved', ms: saved.elapsedMs } : { kind: 'playing', ms: saved.elapsedMs };
}

export function Home() {
  const games = useMemo(() => dailyGames(), []);
  const featured = games[0]!;
  const navigate = useNavigate();
  const wallet = useWallet();
  const [statuses, setStatuses] = useState<Record<string, DailyStatus>>({});
  const [days, setDays] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      const entries = await Promise.all(
        games.map(async (g) => [g.meta.id, statusOf(await store.loadGame(dailySeed(g.meta.id, DAILY_DIFFICULTY)))] as const),
      );
      const records = await store.results();
      if (!alive) return;
      setStatuses(Object.fromEntries(entries));
      setDays(streak(records));
    })();
    return () => {
      alive = false;
    };
  }, [games]);

  const solvedToday = games.filter((g) => statuses[g.meta.id]?.kind === 'solved').length;
  const allDone = solvedToday === games.length;
  const nextDaily = games.find((g) => statuses[g.meta.id]?.kind !== 'solved') ?? featured;
  const dailyPath = (g: AnyGameModule) => playPath(g.meta.id, dailySeed(g.meta.id, DAILY_DIFFICULTY), DAILY_DIFFICULTY);

  return (
    <div className="page page--tabs home">
      <DecorativePattern className="home__checker" width={170} height={150} cell={13} corner="top-left" />

      <header className="home__top">
        <PlayerHeader
          name={PLAYER_NAME || greeting()}
          greeting={PLAYER_NAME ? greeting() : hebrewDate()}
          avatar={<Heart size={22} color="var(--chocolate-strong)" filled />}
          trailing={
            <button className="home__wallet" onClick={() => navigate('/world')} aria-label={`${wallet.stars} כוכבים, לעולם שלי`}>
              <CurrencyIndicator amount={wallet.stars} />
            </button>
          }
        />
      </header>

      <section className="home__brand">
        <h1 className="logo">
          Krazy
          <Sparkle size={16} className="logo__spark" />
        </h1>
        <p className="home__tagline">
          עולם קטן של אתגרים
          <Heart size={14} color="var(--dusty-rose)" />
        </p>
      </section>

      <FeaturedDaily game={featured} status={statuses[featured.meta.id] ?? { kind: 'new' }} onPlay={() => navigate(dailyPath(featured))} onFree={() => navigate(playPath(featured.meta.id, randomSeed(featured.meta.id), DAILY_DIFFICULTY))} />

      <section className="home__section">
        <div className="home__section-head">
          <h2 className="home__h2">קטגוריות</h2>
          <button className="home__link" onClick={() => navigate('/games')}>
            כל המשחקים
          </button>
        </div>
        <div className="home__cats">
          {CATEGORIES.map((c, i) => {
            const count = registry.byCategory(c).length;
            const names = registry.byCategory(c).map((g) => g.meta.name).join(', ');
            return (
              <CategoryCard
                key={c}
                title={CATEGORY_LABEL[c]}
                meta={count === 0 ? 'בקרוב' : count === 1 ? `משחק אחד · ${names}` : `${count} משחקים`}
                art={<CategoryIllustration category={c} />}
                tone={i === 0 ? 'blush' : i % 3 === 0 ? 'beige' : 'white'}
                wide={i === 0}
                muted={count === 0}
                onClick={count > 0 ? () => navigate('/games') : undefined}
              />
            );
          })}
        </div>
      </section>

      <section className="home__section">
        <GameCard tone="beige" className="challenge">
          <RewardIllustration size={60} />
          <div className="challenge__body">
            <p className="challenge__title">האתגר היומי</p>
            <p className="challenge__text">
              {allDone ? `הושלם. ${DAILY_BONUS} כוכבים נוספו` : `כל הפאזלים של היום, ${DAILY_BONUS} כוכבים בונוס`}
            </p>
            <div className="challenge__progress">
              <ProgressBar value={games.length ? solvedToday / games.length : 0} label="התקדמות באתגר היומי" />
              <span className="challenge__count">
                {solvedToday}/{games.length}
              </span>
            </div>
          </div>
          {!allDone && (
            <SecondaryButton small className="challenge__cta" onClick={() => navigate(dailyPath(nextDaily))}>
              להמשיך
            </SecondaryButton>
          )}
        </GameCard>
        {days > 1 && <p className="home__streak">רצף של {days} ימים</p>}
      </section>

      <TabBar />
    </div>
  );
}

function FeaturedDaily({ game, status, onPlay, onFree }: { game: AnyGameModule; status: DailyStatus; onPlay(): void; onFree(): void }) {
  return (
    <section className="home__section">
      <GameCard className="featured">
        <div className="featured__body">
          <p className="featured__eyebrow">הפאזל של היום</p>
          <h2 className="featured__title">{game.meta.name}</h2>
          <p className="featured__meta">
            {DIFFICULTY_LABEL[DAILY_DIFFICULTY]} · כ-{game.meta.minutes} דק׳
          </p>
          <div className="featured__actions">
            {status.kind === 'solved' ? (
              <>
                <span className="featured__done">
                  <IconCheck size={16} />
                  נפתר ב-{formatClock(status.ms)}
                </span>
                <SecondaryButton small onClick={onFree}>
                  עוד אחד
                </SecondaryButton>
              </>
            ) : (
              <PrimaryButton onClick={onPlay} className="featured__play">
                <IconPlay size={18} />
                {status.kind === 'playing' ? `להמשיך · ${formatClock(status.ms)}` : 'לשחק'}
              </PrimaryButton>
            )}
          </div>
        </div>
        <div className="featured__art">
          <SudokuIllustration size={148} />
        </div>
      </GameCard>
    </section>
  );
}
