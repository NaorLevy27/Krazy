import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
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
import { ArcadeMachine } from '../screens/ArcadeMachine';
import { Arcade } from '../screens/Arcade';
import { Museum } from '../screens/Museum';
import { Progress } from '../screens/Progress';
import { Quests } from '../screens/Quests';
import { useSettings } from './settings';
import { WalletProvider } from './wallet';
import { UpdatePrompt } from '../components/UpdatePrompt';

/** Hash routing: works on any static host and inside the installed PWA without rewrites. */
export function App() {
  const { welcomed } = useSettings();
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
        <Route path="/arcade" element={<Arcade />} />
        <Route path="/arcade/:machine" element={<ArcadeMachine />} />
        <Route path="/museum" element={<Museum />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/quests" element={<Quests />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
    </WalletProvider>
  );
}
