import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { DIFFICULTY_LABEL } from '../app/labels';
import { useWallet } from '../app/wallet';
import { onProgressTaken, refreshSocial, setTotals, syncNow, useOnline, type Duel } from './account';
import { answerDuel, canPlay, duelPath, duelSeed, formatOf, gamesLine, outcomeOf, resultPair } from './duel';

/** Keeps the save in the cloud and the friends list fresh, and shows a duel invitation on any screen. */
export function OnlineRuntime() {
  const wallet = useWallet();
  const avatar = useAvatar();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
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

  // A decided match pays each player once, wherever they are, and says who won if they weren't there to see.
  const paid = useRef(new Set<string>());
  const [news, setNews] = useState<readonly Duel[]>([]);
  const { claim, bonusIds, ready } = wallet;
  const watching = decodeURIComponent(search);
  useEffect(() => {
    if (!ready || !social) return;
    for (const d of social.duels) {
      // Matches from before points have no rounds, and paid their boards one by one.
      if (d.status !== 'done' || !canPlay(d) || !Object.values(d.players).some((p) => p.rounds)) continue;
      const id = `duel:${d.id}`;
      if (bonusIds.has(id) || paid.current.has(id)) continue;
      paid.current.add(id);
      void claim(id, outcomeOf(d, social.me.id).stars, 'duel').then(() => void syncNow());
      if (!watching.includes(duelSeed(d.id))) setNews((n) => [...n, d]);
    }
  }, [ready, social, claim, bonusIds, watching]);

  const told = news[0];
  if (told && social && !busy) {
    const o = outcomeOf(told, social.me.id);
    const close = () => setNews((n) => n.slice(1));
    return (
      <div className="invite" role="alertdialog" aria-label="תוצאת תחרות">
        <p>
          <b>{o.mine === 'won' ? `ניצחת את ${told.rival.name}! 🏆` : o.mine === 'lost' ? `הפעם הניצחון של ${told.rival.name}` : `תיקו מול ${told.rival.name}`}</b>
          <br />
          {formatOf(told).name} · אני {resultPair(told, social.me.id)[0]}, {told.rival.name} {resultPair(told, social.me.id)[1]} · <bdi dir="ltr">+{o.stars} ★</bdi> לך
        </p>
        <div>
          <button className="k-btn k-btn--primary" onClick={() => (close(), navigate(duelPath(told)))}>
            לתוצאה המלאה
          </button>
          <button className="k-btn k-btn--secondary" onClick={close}>
            סגירה
          </button>
        </div>
      </div>
    );
  }

  const invite = social?.duels.find((d) => d.status === 'invited' && !d.mine);
  if (!invite || near || !canPlay(invite)) return null;
  const answer = async (yes: boolean) => {
    await answerDuel(invite.id, yes).catch(() => undefined);
    await refreshSocial().catch(() => undefined);
    if (yes) navigate(duelPath(invite));
  };
  return (
    <div className={`invite ${busy ? 'is-small' : ''}`} role="alertdialog" aria-label="הזמנה לדו־קרב">
      <p>
        הזמנה לתחרות מ<b>{invite.rival.name}</b>
        <br />
        {formatOf(invite).icon} {formatOf(invite).name} · {gamesLine(invite)} · {DIFFICULTY_LABEL[invite.difficulty]}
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
