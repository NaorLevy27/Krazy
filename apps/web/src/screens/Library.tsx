import { dailySeed, randomSeed, type AnyGameModule, type Difficulty, type GameCategory } from '@krazy/game-sdk';
import { freshSeed } from '../worker/client';
import type { SavedGame } from '@krazy/storage';
import { formatClock, Heart, IconChevron, IconPlay } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { registry } from '../app/games';
import { CATEGORY_LABEL, DAILY_DIFFICULTY, DIFFICULTY_LABEL } from '../app/labels';
import { store } from '../app/store';
import { DifficultySheet } from '../components/DifficultySheet';
import { useRail } from '../components/useRail';
import { TabBar } from '../components/TabBar';
import { Tour } from '../components/Tour';
import { HelpButton } from '../components/HelpButton';
import { LIBRARY_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { playPath } from '../session/challenge';
import { GameIcon } from '../components/GameIcon';

const ORDER: GameCategory[] = ['challenges', 'logic', 'spatial', 'words', 'numbers', 'geography', 'memory'];
type Filter = 'all' | 'favorites' | GameCategory;

export function Library() {
  const navigate = useNavigate();
  const tour = useTour('library');
  const [picking, setPicking] = useState<AnyGameModule | null>(null);
  // A category chosen on the home screen arrives as ?cat=.
  const [params] = useSearchParams();
  const [filter, setFilter] = useState<Filter>(() => (params.get('cat') as Filter | null) ?? 'all');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recent, setRecent] = useState<SavedGame[]>([]);

  useEffect(() => {
    void store.favorites().then(setFavorites);
    void store.recentGames(6).then((games) => setRecent(games.filter((g) => !g.solved && registry.has(g.gameId)).slice(0, 3)));
  }, []);

  const rail = useRail<HTMLDivElement>(filter);

  const toggleFavorite = async (id: string) => {
    setFavorites(await store.setFavorite(id, !favorites.includes(id)));
  };

  const favoriteGames = favorites.filter((id) => registry.has(id)).map((id) => registry.get(id));
  const chips: { id: Filter; label: string }[] = [
    { id: 'all', label: 'הכל' },
    { id: 'favorites', label: 'מועדפים' },
    ...ORDER.map((c) => ({ id: c, label: CATEGORY_LABEL[c] })),
  ];

  const row = (g: AnyGameModule) => (
    <GameRow key={g.meta.id} game={g} favorite={favorites.includes(g.meta.id)} onToggle={() => toggleFavorite(g.meta.id)} onOpen={() => setPicking(g)} />
  );

  return (
    <div className="page page--tabs lib">
      <header className="page__head">
        <h1 className="page__title">משחקים</h1>
        <p className="page__sub">כל פאזל נוצר מחדש, בלי סוף</p>
        <HelpButton onClick={tour.start} />
      </header>

      <div {...rail} className="chips" role="tablist" aria-label="סינון משחקים">
        {chips.map((c) => (
          <button key={c.id} role="tab" aria-selected={filter === c.id} className={`chip ${filter === c.id ? 'is-on' : ''}`} onClick={() => setFilter(c.id)}>
            {c.id === 'favorites' && <Heart size={13} filled={filter === c.id} color="currentColor" />}
            {c.label}
          </button>
        ))}
      </div>

      {filter === 'all' && recent.length > 0 && (
        <section className="section">
          <h2 className="section__title">להמשיך מאיפה שעצרת</h2>
          <div className="game-list">
            {recent.map((s) => {
              const g = registry.get(s.gameId);
              return (
                <button key={s.seed} className="resume" onClick={() => navigate(playPath(s.gameId, s.seed, s.difficulty as Difficulty))}>
                  <span className="resume__play">
                    <IconPlay size={16} />
                  </span>
                  <span className="resume__body">
                    <span className="resume__name">{g.meta.name}</span>
                    <span className="resume__meta">
                      {s.seed.startsWith('daily:') ? 'הפאזל היומי' : DIFFICULTY_LABEL[s.difficulty as Difficulty]} · {formatClock(s.elapsedMs)}
                    </span>
                  </span>
                  <IconChevron size={18} className="game-row__chev" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {filter === 'all' && favoriteGames.length > 0 && (
        <section className="section">
          <h2 className="section__title">המועדפים שלך</h2>
          <div className="game-list">{favoriteGames.map(row)}</div>
        </section>
      )}

      {filter === 'favorites' && (
        <section className="section">
          {favoriteGames.length > 0 ? (
            <div className="game-list">{favoriteGames.map(row)}</div>
          ) : (
            <div className="empty">
              <Heart size={28} color="var(--dusty-rose)" />
              <p>עוד אין מועדפים. לב על משחק שומר אותו כאן.</p>
            </div>
          )}
        </section>
      )}

      {ORDER.filter((c) => filter === 'all' || filter === c).map((category) => {
        // Favourites already have their own place at the top of the full list.
        const games = registry.byCategory(category).filter((g) => filter !== 'all' || !favorites.includes(g.meta.id));
        if (filter === 'all' && !games.length) return null;
        return (
          <section key={category} className="section">
            <h2 className="section__title">{CATEGORY_LABEL[category]}</h2>
            {games.length > 0 ? (
              <div className="game-list">{games.map(row)}</div>
            ) : (
              <p className="soon">משחקים חדשים בדרך</p>
            )}
          </section>
        );
      })}

      <DifficultySheet
        game={picking}
        onClose={() => setPicking(null)}
        onStages={() => {
          if (!picking) return;
          navigate(`/stages/${picking.meta.id}`);
          setPicking(null);
        }}
        onDaily={() => {
          if (!picking) return;
          navigate(playPath(picking.meta.id, dailySeed(picking.meta.id, DAILY_DIFFICULTY), DAILY_DIFFICULTY));
          setPicking(null);
        }}
        onPick={(d) => {
          if (!picking) return;
          const id = picking.meta.id;
          setPicking(null);
          void freshSeed(id, d).then(
            (seed) => navigate(playPath(id, seed, d)),
            () => navigate(playPath(id, randomSeed(id), d)),
          );
        }}
      />
      <TabBar />
      <Tour open={tour.open} steps={LIBRARY_TOUR} onClose={tour.close} />
    </div>
  );
}

function GameRow({ game, favorite, onToggle, onOpen }: { game: AnyGameModule; favorite: boolean; onToggle(): void; onOpen(): void }) {
  return (
    <div className="game-row">
      <button className="game-row__main" onClick={onOpen}>
        <span className="game-row__art">
          <GameIcon id={game.meta.id} size={46} />
        </span>
        <span className="game-row__body">
          <span className="game-row__name">{game.meta.name}</span>
          <span className="game-row__tag">
            {game.meta.daily && <b className="game-row__daily">יומי</b>}
            {game.meta.tagline} · כ-{game.meta.minutes} דק׳
          </span>
        </span>
      </button>
      <button
        className={`fav ${favorite ? 'is-on' : ''}`}
        onClick={onToggle}
        aria-pressed={favorite}
        aria-label={favorite ? `להסיר את ${game.meta.name} מהמועדפים` : `להוסיף את ${game.meta.name} למועדפים`}
      >
        <Heart size={20} filled={favorite} color={favorite ? 'var(--dusty-rose)' : 'var(--chocolate-mute)'} />
      </button>
    </div>
  );
}
