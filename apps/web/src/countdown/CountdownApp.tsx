import { HashRouter, Navigate, Route, Routes, useParams, useSearchParams } from 'react-router-dom';
import { Play } from '../screens/Play';
import { WalletProvider } from '../app/wallet';
import { UpdatePrompt } from '../components/UpdatePrompt';
import { Countdown } from './Countdown';
import { doorFor, openDoors } from './plan';
import { useEffect, useState } from 'react';
import { useClockSynced } from './useClock';

/** The countdown on its own: the calendar, a door's card, and the puzzles of open doors. */
export function CountdownApp() {
  useClockSynced();
  return (
    <WalletProvider>
      <UpdatePrompt />
      <HashRouter>
        <Routes>
          <Route path="/c" element={<Countdown />} />
          <Route path="/c/:n" element={<Countdown />} />
          <Route path="/today" element={<Today />} />
          <Route path="/play/:gameId" element={<DoorPlay />} />
          <Route path="*" element={<Navigate to="/c" replace />} />
        </Routes>
      </HashRouter>
    </WalletProvider>
  );
}

/** Only the puzzle behind an open door; anything else goes back to the calendar. */
function DoorPlay() {
  const { gameId = '' } = useParams();
  const [params] = useSearchParams();
  return doorFor(gameId, params.get('seed'), Number(params.get('d'))) ? <Play /> : <Navigate to="/c" replace />;
}

/**
 * One link for every day (the one in the daily SMS): opens the latest open door, by the
 * server's clock, or the calendar before the first one.
 */
function Today() {
  const synced = useClockSynced();
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setWaited(true), 3000);
    return () => window.clearTimeout(t);
  }, []);
  if (!synced && !waited) return null;
  const latest = openDoors().at(-1);
  return <Navigate to={latest ? `/c/${latest.n}` : '/c'} replace />;
}
