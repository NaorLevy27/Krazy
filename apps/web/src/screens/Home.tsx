import { DAILY_BONUS } from '@krazy/economy';
import { dailySeed, type AnyGameModule, type GameCategory } from '@krazy/game-sdk';
import type { SavedGame } from '@krazy/storage';
import {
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
  Sparkle,
  SudokuIllustration,
} from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { dailyGames } from '../app/daily';
import { registry } from '../app/games';
import { CATEGORY_LABEL, DAILY_DIFFICULTY, DIFFICULTY_LABEL, hebrewDate } from '../app/labels';
import { greeting, PLAYER_NAME } from '../app/personal';
import { store } from '../app/store';
import { useWallet } from '../app/wallet';
import { TabBar } from '../components/TabBar';
import { playPath } from '../session/challenge';

type DailyStatus = { kind: 'new' } | { kind: 'playing'; ms: number } | { kind: 'solved'; ms: number };

const CATEGORIES: GameCategory[] = ['challenges', 'logic', 'spatial', 'words', 'numbers', 'geography', 'memory'];

function statusOf(saved: SavedGame | undefined): DailyStatus {
  if (!saved) return { kind: 'new' };
  return saved.solved ? { kind: 'solved', ms: saved.elapsedMs } : { kind: 'playing', ms: saved.elapsedMs };
}

const dailyPath = (g: AnyGameModule) => playPath(g.meta.id, dailySeed(g.meta.id, DAILY_DIFFICULTY), DAILY_DIFFICULTY);

/** One screen, no scrolling: brand, the next daily, the day's three, and the categories strip. */
export function Home() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const games = useMemo(() => dailyGames(), []);
  const [statuses, setStatuses] = useState<Record<string, DailyStatus>>({});

  useEffect(() => {
    let alive = true;
    void Promise.all(games.map(async (g) => [g.meta.id, statusOf(await store.loadGame(dailySeed(g.meta.id, DAILY_DIFFICULTY)))] as const)).then(
      (entries) => alive && setStatuses(Object.fromEntries(entries)),
    );
    return () => {
      alive = false;
    };
  }, [games]);

  const status = (g: AnyGameModule) => statuses[g.meta.id] ?? { kind: 'new' as const };
  const solved = games.filter((g) => status(g).kind === 'solved').length;
  const next = games.find((g) => status(g).kind !== 'solved');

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
          <img className="logo__img" src={`${import.meta.env.BASE_URL}brand/logo.webp`} alt="Krazy" width={960} height={475} decoding="async" />
        </h1>
        <p className="home__tagline">
          עולם קטן של אתגרים
          <Heart size={14} color="var(--dusty-rose)" />
        </p>
      </section>

      <section className="home__section">
        {next ? (
          <GameCard className="featured">
            <div className="featured__body">
              <p className="featured__eyebrow">הבא בתור היום</p>
              <h2 className="featured__title">{next.meta.name}</h2>
              <p className="featured__meta">
                {DIFFICULTY_LABEL[DAILY_DIFFICULTY]} · כ-{next.meta.minutes} דק׳
              </p>
              <PrimaryButton onClick={() => navigate(dailyPath(next))} className="featured__play">
                <IconPlay size={18} />
                {status(next).kind === 'playing' ? `להמשיך · ${formatClock((status(next) as { ms: number }).ms)}` : 'לשחק'}
              </PrimaryButton>
            </div>
            <div className="featured__art">
              {next.meta.id === 'sudoku' ? <SudokuIllustration size={132} /> : <FeaturedArt category={next.meta.category} />}
            </div>
          </GameCard>
        ) : (
          <GameCard className="featured featured--done">
            <div className="featured__body">
              <p className="featured__eyebrow">כל הפאזלים של היום נפתרו</p>
              <h2 className="featured__title">כל הכבוד</h2>
              <p className="featured__meta">{DAILY_BONUS} כוכבים בונוס נוספו. מחר יש עוד</p>
            </div>
            <div className="featured__art">
              <FeaturedArt category="memory" />
            </div>
          </GameCard>
        )}
      </section>

      <section className="home__section">
        <GameCard tone="beige" className="today">
          <div className="today__head">
            <p className="today__title">האתגר היומי</p>
            <span className="today__count">
              {solved}/{games.length}
            </span>
          </div>
          <ProgressBar value={solved / games.length} label="התקדמות באתגר היומי" />
          <div className="today__links">
            <button className="today__all" onClick={() => navigate('/daily')}>
              כל היומיים של היום ←
            </button>
            <button className="today__all" onClick={() => navigate('/achievements')}>
              🏆 הישגים
            </button>
          </div>
          <div className="today__list">
            {games.map((g) => {
              const st = status(g);
              return (
                <button key={g.meta.id} className={`today__item ${st.kind === 'solved' ? 'is-done' : ''}`} onClick={() => navigate(dailyPath(g))}>
                  <span className="today__art">
                    <CategoryIllustration category={g.meta.category} size={30} />
                  </span>
                  <span className="today__name">{g.meta.name}</span>
                  <span className="today__status">
                    {st.kind === 'solved' ? <IconCheck size={15} /> : st.kind === 'playing' ? formatClock(st.ms) : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </GameCard>
      </section>

      <section className="home__section home__section--cats">
        <div className="home__section-head">
          <h2 className="home__h2">קטגוריות</h2>
          <button className="home__link" onClick={() => navigate('/games')}>
            כל המשחקים
          </button>
        </div>
        <div className="cats-strip">
          {CATEGORIES.map((c) => {
            const count = registry.byCategory(c).length;
            return (
              <button key={c} className={`cat-chip ${count === 0 ? 'is-muted' : ''}`} onClick={() => navigate('/games')} disabled={count === 0}>
                <CategoryIllustration category={c} size={40} />
                <span className="cat-chip__name">{CATEGORY_LABEL[c]}</span>
                <span className="cat-chip__meta">{count === 0 ? 'בקרוב' : `${count} משחקים`}</span>
              </button>
            );
          })}
        </div>
      </section>

      <TabBar />
    </div>
  );
}

function FeaturedArt({ category }: { category: GameCategory }) {
  return (
    <div className="featured__blob">
      <CategoryIllustration category={category} size={92} />
    </div>
  );
}
