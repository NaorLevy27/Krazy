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
import { WalletProvider } from './wallet';
import { UpdatePrompt } from '../components/UpdatePrompt';

/** Hash routing: works on any static host and inside the installed PWA without rewrites. */
export function App() {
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
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
    </WalletProvider>
  );
}
