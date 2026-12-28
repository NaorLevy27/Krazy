import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { useWallet } from '../app/wallet';
import { onProgressTaken, refreshSocial, setTotals, syncNow, useOnline } from './account';
import { answerDuel, duelPath } from './duel';

/** Keeps the save in the cloud and the friends list fresh, and shows a duel invitation on any screen. */
export function OnlineRuntime() {
  const wallet = useWallet();
  const avatar = useAvatar();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { session, social } = useOnline();
  const signedIn = session !== null;
  setTotals({ stars: wallet.lifetime, avatar });

  const refresh = useRef(wallet.refresh);
  refresh.current = wallet.refresh;
  useEffect(() => onProgressTaken(() => void refresh.current()), []);

  // The save goes up when a game ends, every couple of minutes, and when the app is put away.
  const count = wallet.results.length + wallet.purchases.length;
  useEffect(() => {
    if (!signedIn || !wallet.ready) return;
    const t = window.setTimeout(() => void syncNow(), 1500);
    return () => window.clearTimeout(t);
  }, [signedIn, wallet.ready, count]);
  useEffect(() => {
    if (!signedIn) return;
    const timer = window.setInterval(() => document.visibilityState === 'visible' && void syncNow(), 120_000);
    const onChange = () => void syncNow();
    document.addEventListener('visibilitychange', onChange);
    window.addEventListener('online', onChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onChange);
      window.removeEventListener('online', onChange);
    };
  }, [signedIn]);

  const busy = pathname.startsWith('/play');
  const near = pathname === '/friends';
  useEffect(() => {
    if (!signedIn) return;
    const ask = () => document.visibilityState === 'visible' && void refreshSocial().catch(() => undefined);
    ask();
    const timer = window.setInterval(ask, near ? 5_000 : 15_000);
    return () => window.clearInterval(timer);
  }, [signedIn, near]);

  const invite = social?.duels.find((d) => d.status === 'invited' && !d.mine);
  if (!invite || near || !registry.has(invite.gameId)) return null;
  const answer = async (yes: boolean) => {
    await answerDuel(invite.id, yes).catch(() => undefined);
    await refreshSocial().catch(() => undefined);
    if (yes) navigate(duelPath(invite));
  };
  return (
    <div className={`invite ${busy ? 'is-small' : ''}`} role="alertdialog" aria-label="הזמנה לדו־קרב">
      <p>
        הזמנה לדו־קרב מ<b>{invite.rival.name}</b>: {registry.get(invite.gameId).meta.name}, {DIFFICULTY_LABEL[invite.difficulty]}
      </p>
      <div>
        <button className="k-btn k-btn--primary" onClick={() => void answer(true)}>
          יאללה
        </button>
        <button className="k-btn k-btn--secondary" onClick={() => void answer(false)}>
          לא עכשיו
        </button>
      </div>
    </div>
  );
}
