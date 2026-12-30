import { Navigate, useSearchParams } from 'react-router-dom';
import { ModeCards } from '../components/Modes';
import { Purse } from '../components/Purse';
import { TabBar } from '../components/TabBar';

/** The ways to play, all six on one screen. */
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
      <ModeCards tall />
      <TabBar />
    </div>
  );
}
