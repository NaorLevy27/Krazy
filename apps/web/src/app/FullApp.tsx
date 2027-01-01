import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Home } from '../screens/Home';
import { Achievements } from '../screens/Achievements';
import { Daily } from '../screens/Daily';
import { Table } from '../screens/Table';
import { FindMatch, PartyMenu, PartyScreen } from '../screens/Party';
import { PartyRing } from '../online/PartyRing';
import { Together } from '../screens/Together';
import { Library } from '../screens/Library';
import { Stages } from '../screens/Stages';
import { Play } from '../screens/Play';
import { Guide } from '../screens/Guide';
import { Settings } from '../screens/Settings';
import { lazy, Suspense, useEffect, useState } from 'react';
import { needsLook, OFFER, Onboarding } from '../screens/Onboarding';
import { online, signedOut } from '../online/account';
import { isVeteran, step } from '../online/measure';
import { Hall } from '../arcade/Hall';
import { Visit } from '../screens/Visit';
import { PlacesKeeper } from '../online/league';
import { endRace } from './ghosts';
import { RoomKeeper } from './room';
import { ShelfScreen } from '../arcade/Shelf';
import { Prizes } from '../arcade/Prizes';
import { LightWheel } from '../arcade/Wheel';
import { Shoot } from '../arcade/Shoot';
import { PinsGame } from '../arcade/PinsGame';
import { Me } from '../screens/Me';
import { Gifts } from '../screens/Gifts';
import { Music } from '../components/Music';
import { NetWord } from '../components/Net';
import { startNet } from './net';
import { Roof } from '../arcade/Roof';
import { SetsScreen } from '../arcade/Sets';
import { ClawFrame } from '../arcade/ClawFrame';
import { ActStage } from '../arcade/act';
import { Profile } from '../screens/Profile';
import { keepOrigin, startAtHome } from './places';
import { useSettings } from './settings';
import { giftOpen } from '../countdown/plan';
import { useClockSynced } from '../countdown/useClock';
import { CountdownApp } from '../countdown/CountdownApp';
import { Shop } from '../screens/Shop';
import { Local } from '../screens/Local';
import { PlayMenu, QuickStart } from '../screens/PlayMenu';
import { CodeOverlay } from '../components/Recovery';
import { Story } from '../screens/Story';
import { LevelsScreen, PassScreen, Taken } from '../screens/Trail';
import { createPortal } from 'react-dom';
import { useWallet } from './wallet';
import { SerialKeeper } from '../online/serials';
import { Friends } from '../screens/Friends';
import { OnlineRuntime } from '../online/OnlineProvider';
import { WalletProvider } from './wallet';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { LeagueKeeper } from '../components/League';

// The machine brings a physics engine with it: fetched only when someone walks up to one.
const bring = () => import('../arcade/ClawMachine').then((m) => ({ default: m.ClawMachine }));
const ClawMachine = lazy(bring);
/** An address from before: links in old notifications and shared messages still arrive, with what they carry. */
/** Remembers where games and machines are opened from. */
function Origin() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    keepOrigin(pathname + search);
    if (!pathname.startsWith('/play/')) endRace();
  }, [pathname, search]);
  return null;
}
const Moved = ({ to }: { to: string }) => <Navigate to={to + useLocation().search} replace />;

/**
 * All of Krazy. Hash routing: works on any static host and inside the installed PWA without
 * rewrites. Never part of the countdown build (see the countdown gate in vite.config.ts).
 */
/** The month's secret, told wherever one is when it is found, but never over a board. */
function SecretFound() {
  const { secret, secretTold } = useWallet(), { pathname } = useLocation();
  return secret && !/^\/(play|table|party)\//.test(pathname) ? createPortal(<Taken g={secret} title="מצאת את הפריט הסודי!" onClose={secretTold} />, document.body) : null;
}

export function FullApp() {
  useState(startAtHome);
  useState(startNet);
  const { welcomed } = useSettings();
  useClockSynced();
  // Signed out: that is where it goes on. And whoever has no character yet makes one, once.
  const [offer, setOffer] = useState(() => welcomed && !online().session && (signedOut() || needsLook()));
  // One more day this phone came by, counted without a name.
  useEffect(() => {
    if (!welcomed && !giftOpen()) return;
    const here = () => document.visibilityState === 'visible' && step('open', isVeteran(welcomed));
    here();
    document.addEventListener('visibilitychange', here);
    return () => document.removeEventListener('visibilitychange', here);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Brought ahead, once the phone has nothing better to do: it opens at once when it is wanted.
  useEffect(() => {
    const t = window.setTimeout(() => void bring().catch(() => undefined), 4_000);
    return () => window.clearTimeout(t);
  }, []);
  // A guest who finished a first game makes a character there and then.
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
    <CodeOverlay />
        <Onboarding playing={welcomed && offer} onDone={() => setOffer(false)} />
      </>
    );
  return (
    <ErrorBoundary>
    <WalletProvider>
    <CodeOverlay />
    <HashRouter>
      <Origin />
      <RoomKeeper />
      <PlacesKeeper />
      <LeagueKeeper />
      <OnlineRuntime />
      <PartyRing />
      <Music />
      <NetWord />
      <ActStage />
      <SecretFound />
      <SerialKeeper />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/games" element={<PlayMenu />} />
        <Route path="/games/free" element={<Library />} />
        <Route path="/games/casual" element={<Moved to="/games/free" />} />
        <Route path="/games/alone" element={<Moved to="/games/free" />} />
        <Route path="/quick" element={<QuickStart />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/story" element={<Story />} />
        <Route path="/trail" element={<PassScreen />} />
        <Route path="/levels" element={<LevelsScreen />} />
        <Route path="/together" element={<Together />} />
        <Route path="/games/friends" element={<Moved to="/together" />} />
        <Route path="/games/battle" element={<Moved to="/together" />} />
        <Route path="/games/versus" element={<Moved to="/together" />} />
        <Route path="/find/quick" element={<Moved to="/find/ranked" />} />
        <Route path="/find/:mode" element={<FindMatch />} />
        <Route path="/party" element={<PartyMenu />} />
        <Route path="/party/:id" element={<PartyScreen />} />
        <Route path="/table/:id" element={<Table />} />
        <Route path="/visit/:id" element={<Visit />} />
        <Route path="/friends" element={<Friends />} />
        <Route path="/daily" element={<Daily />} />
        <Route path="/stages/:gameId" element={<Stages />} />
        <Route path="/achievements" element={<Achievements />} />
        <Route path="/play/:gameId" element={<Play />} />
        <Route path="/arcade" element={<Hall />} />
        <Route path="/shelf" element={<ShelfScreen />} />
        <Route path="/camp/*" element={<Navigate to="/shelf" replace />} />
        <Route path="/garden/:id" element={<Navigate to="/friends" replace />} />
        <Route path="/shelf/all" element={<Moved to="/shelf" />} />
        <Route path="/arcade/shelf" element={<Moved to="/shelf" />} />
        <Route path="/local" element={<Local />} />
        <Route path="/arcade/mine" element={<Hall />} />
        <Route path="/arcade/prizes" element={<Prizes />} />
        <Route path="/arcade/sets" element={<SetsScreen />} />
        <Route path="/arcade/roof" element={<Roof />} />
        <Route path="/arcade/wheel" element={<LightWheel />} />
        <Route path="/arcade/shoot" element={<Shoot />} />
        <Route path="/arcade/pins" element={<PinsGame />} />
        <Route path="/arcade/:id" element={<Suspense fallback={<ClawFrame />}><ClawMachine /></Suspense>} />
        <Route path="/guide" element={<Guide />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/me" element={<Me />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/gifts" element={<Gifts />} />
        {/* The city is closed: every old door leads to the arcade. */}
        {['/world/*', '/wheel', '/house', '/museum', '/progress', '/quests'].map((p) => (
          <Route key={p} path={p} element={<Navigate to="/arcade" replace />} />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
    </WalletProvider>
    </ErrorBoundary>
  );
}
