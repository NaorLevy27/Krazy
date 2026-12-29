import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Home } from '../screens/Home';
import { Achievements } from '../screens/Achievements';
import { Daily } from '../screens/Daily';
import { Games } from '../screens/Games';
import { Battle } from '../screens/Battle';
import { Table } from '../screens/Table';
import { VersusTables } from '../screens/Versus';
import { Library } from '../screens/Library';
import { Stages } from '../screens/Stages';
import { Play } from '../screens/Play';
import { Shop } from '../screens/Shop';
import { World } from '../screens/World';
import { Guide } from '../screens/Guide';
import { Settings } from '../screens/Settings';
import { useEffect, useState } from 'react';
import { accountAsked, OFFER, Onboarding } from '../screens/Onboarding';
import { online, signedOut } from '../online/account';
import { isVeteran, step } from '../online/measure';
import { Wheel } from '../screens/Wheel';
import { Me } from '../screens/Me';
import { House } from '../screens/House';
import { Profile } from '../screens/Profile';
import { Museum } from '../screens/Museum';
import { Progress } from '../screens/Progress';
import { Quests } from '../screens/Quests';
import { useSettings } from './settings';
import { giftOpen } from '../countdown/plan';
import { useClockSynced } from '../countdown/useClock';
import { CountdownApp } from '../countdown/CountdownApp';
import { Friends } from '../screens/Friends';
import { OnlineRuntime } from '../online/OnlineProvider';
import { WalletProvider } from './wallet';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { UpdatePrompt } from '../components/UpdatePrompt';

/**
 * All of Krazy. Hash routing: works on any static host and inside the installed PWA without
 * rewrites. Never part of the countdown build (see the countdown gate in vite.config.ts).
 */
export function FullApp() {
  const { welcomed } = useSettings();
  useClockSynced();
  // Someone who played before there were accounts is offered one, once.
  const [offer, setOffer] = useState(() => welcomed && !online().session && (signedOut() || !accountAsked()));
  // One more day this phone came by, counted without a name.
  useEffect(() => {
    if (!welcomed && !giftOpen()) return;
    const here = () => document.visibilityState === 'visible' && step('open', isVeteran(welcomed));
    here();
    document.addEventListener('visibilitychange', here);
    return () => document.removeEventListener('visibilitychange', here);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A guest who finished a first game is offered an account there and then.
  useEffect(() => {
    const ask = () => setOffer(true);
    window.addEventListener(OFFER, ask);
    return () => window.removeEventListener(OFFER, ask);
  }, []);
  // The full build goes live half an hour before her birthday: until midnight by the server's
  // clock, a phone that never opened Krazy still sees the countdown. Naor's devices are welcomed.
  if (!welcomed && !giftOpen()) return <CountdownApp />;
  if (!welcomed || offer)
    return (
      <>
        <UpdatePrompt />
        <Onboarding playing={welcomed && offer} onDone={() => setOffer(false)} />
      </>
    );
  return (
    <ErrorBoundary>
    <WalletProvider>
    <UpdatePrompt />
    <HashRouter>
      <OnlineRuntime />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/games" element={<Games />} />
        <Route path="/games/casual" element={<Library />} />
        <Route path="/games/battle" element={<Battle />} />
        <Route path="/games/versus" element={<VersusTables />} />
        <Route path="/table/:id" element={<Table />} />
        <Route path="/friends" element={<Friends />} />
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
    </ErrorBoundary>
  );
}
