import { HashRouter, Navigate, Route, Routes, useParams, useSearchParams } from 'react-router-dom';
import { Play } from '../screens/Play';
import { WalletProvider } from '../app/wallet';
import { UpdatePrompt } from '../components/UpdatePrompt';
import { Countdown } from './Countdown';
import { doorFor } from './plan';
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
