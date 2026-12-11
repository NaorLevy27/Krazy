import { HashRouter, Navigate, Route, Routes, useParams, useSearchParams } from 'react-router-dom';
import { Home } from '../screens/Home';
import { Achievements } from '../screens/Achievements';
import { Daily } from '../screens/Daily';
import { Library } from '../screens/Library';
import { Stages } from '../screens/Stages';
import { Play } from '../screens/Play';
import { Shop } from '../screens/Shop';
import { World } from '../screens/World';
import { Guide } from '../screens/Guide';
import { Settings } from '../screens/Settings';
import { Welcome } from '../screens/Welcome';
import { Wheel } from '../screens/Wheel';
import { Me } from '../screens/Me';
import { House } from '../screens/House';
import { Profile } from '../screens/Profile';
import { Museum } from '../screens/Museum';
import { Progress } from '../screens/Progress';
import { Quests } from '../screens/Quests';
import { useSettings } from './settings';
import { Countdown } from '../countdown/Countdown';
import { doorFor, giftOpen } from '../countdown/plan';
import { WalletProvider } from './wallet';
import { UpdatePrompt } from '../components/UpdatePrompt';

/** Hash routing: works on any static host and inside the installed PWA without rewrites. */
export function App() {
  const { welcomed } = useSettings();
  // Until her birthday, a phone that never opened Krazy sees only the countdown. Krazy opens,
  // with its welcome, at midnight on the day. Naor's devices have been welcomed long ago.
  if (!welcomed && !giftOpen()) return <CountdownApp />;
  if (!welcomed) return <Welcome />;
  return (
    <WalletProvider>
    <UpdatePrompt />
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/games" element={<Library />} />
        <Route path="/daily" element={<Daily />} />
        <Route path="/stages/:gameId" element={<Stages />} />
        <Route path="/achievements" element={<Achievements />} />
        <Route path="/play/:gameId" element={<Play />} />
        <Route path="/world" element={<World />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/guide" element={<Guide />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/wheel" element={<Wheel />} />
        <Route path="/me" element={<Me />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/house" element={<House />} />
        <Route path="/arcade/*" element={<Navigate to="/world" replace />} />
        <Route path="/museum" element={<Museum />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/quests" element={<Quests />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
    </WalletProvider>
  );
}

/** The countdown on its own: the calendar, a door's card, and the puzzles of open doors. */
function CountdownApp() {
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
