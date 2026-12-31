import type { SavedGame } from '@krazy/storage';
import { formatClock } from '@krazy/ui';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { registry } from '../app/games';
import { useDailyLevel } from '../app/dailyLevel';
import { keepOrigin } from '../app/places';
import { pickQuick, startQuick } from '../app/quick';
import { useRecords } from '../app/records';
import { store } from '../app/store';
import { GameIcon } from '../components/GameIcon';
import { NeedsNet } from '../components/Net';
import { ModeCards } from '../components/Modes';
import { Purse } from '../components/Purse';
import { TabBar } from '../components/TabBar';
import { playPath } from '../session/challenge';

/** The ways to play, all on one screen, with the day's page over them. */
export function PlayMenu() {
  const [params] = useSearchParams();
  // Links from before the menu pointed at the games themselves.
  if (params.has('open') || params.has('cat')) return <Navigate to={`/games/free?${params}`} replace />;
  return (
    <div className="page page--tabs ways">
      <header className="guide__top">
        <h1 className="page__title">לשחק</h1>
        <Purse />
      </header>
      <NeedsNet what="משחקים עם אחרים" />
      <Half />
      <Today />
      <ModeCards tall />
      <TabBar />
    </div>
  );
}

/** A game that was left in the middle. */
function Half() {
  const navigate = useNavigate(), [half, setHalf] = useState<SavedGame | null>(null);
  useEffect(() => {
    let alive = true;
    void store.recentGames(40).then((all) => alive && setHalf(all.find((g) => registry.has(g.gameId) && !g.solved && g.elapsedMs > 3_000) ?? null));
    return () => {
      alive = false;
    };
  }, []);
  if (!half) return null;
  return (
    <button className="modes__half" onClick={() => navigate(playPath(half.gameId, half.seed, half.difficulty as never))}>
      <GameIcon id={half.gameId} size={34} />
      <span>
        <b>להמשיך מאיפה שעצרת</b>
        <small>
          {registry.get(half.gameId).meta.name} · {formatClock(half.elapsedMs)}
        </small>
      </span>
      <i aria-hidden="true">‹</i>
    </button>
  );
}

function Today() {
  const navigate = useNavigate();
  return (
    <button className="modes__half is-day" onClick={() => navigate('/daily')}>
      <span className="modes__pic" aria-hidden="true">📅</span>
      <span>
        <b>האתגר היומי</b>
        <small>שלושה משחקים, רגוע או מאתגר</small>
      </span>
      <i aria-hidden="true">‹</i>
    </button>
  );
}
/** From the menu to a quick game. */
export function QuickStart() {
  const navigate = useNavigate(), records = useRecords(), [d] = useDailyLevel(), once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    keepOrigin('/games');
    void startQuick(pickQuick(records, d)).then((to) => navigate(to, { replace: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
