import { randomSeed, type AnyGameModule, type GameCategory } from '@krazy/game-sdk';
import { freshSeed } from '../worker/client';
import { Heart, IconBack } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { registry } from '../app/games';
import { dailyPick, useDailyLevel } from '../app/dailyLevel';
import { CATEGORY_LABEL } from '../app/labels';
import { store } from '../app/store';
import { DifficultySheet } from '../components/DifficultySheet';
import { useRail } from '../components/useRail';
import { recordText, topRecord, useRecords } from '../app/records';
import { MasteryBar, MasteryMark } from '../components/Mastery';
import { TabBar } from '../components/TabBar';
import { Purse } from '../components/Purse';
import { playPath } from '../session/challenge';
import { GameIcon } from '../components/GameIcon';

const ORDER: GameCategory[] = ['challenges', 'logic', 'spatial', 'words', 'numbers', 'geography', 'memory'];
/** The game worth meeting first: it stands at the head of the list. */
const PICK = 'travle';
type Filter = 'all' | 'favorites' | GameCategory;

let kept: { filter: Filter; find: string } = { filter: 'all', find: '' };

export function Library() {
  const navigate = useNavigate();
  const [dayLevel] = useDailyLevel();
  const [picking, setPicking] = useState<AnyGameModule | null>(null);
  // A category chosen on the home screen arrives as ?cat=.
  const [params] = useSearchParams();
  // A task on the trail sends straight to its game.
  useEffect(() => {
    const id = params.get('open');
    if (id && registry.has(id)) setPicking(registry.get(id));
  }, [params]);
  const [filter, setFilter] = useState<Filter>(() => (params.get('cat') as Filter | null) ?? kept.filter);
  const [find, setFind] = useState(kept.find);
  // Left for another tab and back: the list is as it was.
  useEffect(() => void (kept = { filter, find }), [filter, find]);
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    void store.favorites().then(setFavorites);
  }, []);

  const records = useRecords(), best = (id: string) => topRecord(records, id);
  const rail = useRail<HTMLDivElement>(filter);

  const toggleFavorite = async (id: string) => {
    setFavorites(await store.setFavorite(id, !favorites.includes(id)));
  };

  // Favourites first, then by kind.
  const all = ORDER.flatMap((c) => registry.byCategory(c));
  const said = find.trim();
  const shown = said ? all.filter((g) => g.meta.name.includes(said) || g.meta.tagline.includes(said)) : (filter === 'favorites' ? all : all.filter((g) => filter === 'all' || g.meta.category === filter))
    .filter((g) => filter !== 'favorites' || favorites.includes(g.meta.id))
    .sort((a, b) => Number(favorites.includes(b.meta.id)) - Number(favorites.includes(a.meta.id)) || Number(b.meta.id === PICK) - Number(a.meta.id === PICK));
  const chips: { id: Filter; label: string }[] = [
    { id: 'all', label: 'הכל' },
    { id: 'favorites', label: 'מועדפים' },
    ...ORDER.map((c) => ({ id: c, label: CATEGORY_LABEL[c] })),
  ];

  return (
    <div className="page page--tabs lib">
      <header className="guide__top">
        <span className="sub__back">
          <button className="icon-btn" onClick={() => navigate('/games')} aria-label="חזרה">
            <IconBack />
          </button>
          <h1 className="page__title">פריסטייל</h1>
        </span>
        <Purse />
      </header>

      <div className="lib__find">
        <span aria-hidden="true">🔍</span>
        <input type="text" inputMode="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="לחפש משחק" aria-label="לחפש משחק" autoComplete="off" autoCorrect="off" enterKeyHint="search" />
        {find && (
          <button aria-label="לנקות" onClick={() => setFind('')}>
            ✕
          </button>
        )}
      </div>

      <div {...rail} className="chips" role="tablist" aria-label="סינון משחקים">
        {chips.map((c) => (
          <button key={c.id} role="tab" aria-selected={filter === c.id} className={`chip ${filter === c.id ? 'is-on' : ''}`} onClick={() => setFilter(c.id)}>
            {c.id === 'favorites' && <Heart size={13} filled={filter === c.id} color="currentColor" />}
            {c.label}
          </button>
        ))}
      </div>

      {shown.length > 0 ? (
        <div className="lib__grid">
          {shown.map((g) => (
            <button key={g.meta.id} className="lib__tile" onClick={() => setPicking(g)}>
              <GameIcon id={g.meta.id} size={44} />
              <span>{g.meta.name}</span>
              {best(g.meta.id) && <small className="lib__best">🏁 {recordText(best(g.meta.id)!.result, true)}</small>}
              <MasteryMark game={g.meta.id} />
              <MasteryBar game={g.meta.id} />
              {g.meta.id === PICK && <em className="lib__pick">מומלץ</em>}
              {favorites.includes(g.meta.id) && <Heart size={13} filled color="var(--dusty-rose)" />}
            </button>
          ))}
        </div>
      ) : (
        <p className="empty">{said ? `אין משחק בשם ״${said}״.` : 'עוד אין מועדפים. פותחים משחק ונוגעים בלב.'}</p>
      )}

      <DifficultySheet
        game={picking}
        favorite={picking !== null && favorites.includes(picking.meta.id)}
        onFavorite={() => picking && void toggleFavorite(picking.meta.id)}
        onClose={() => setPicking(null)}
        onStages={() => {
          if (!picking) return;
          navigate(`/stages/${picking.meta.id}`);
          setPicking(null);
        }}
        onDaily={() => {
          if (!picking) return;
          void dailyPick(picking.meta.id, new Date(), dayLevel).then((p) => navigate(p.path));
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
    </div>
  );
}
