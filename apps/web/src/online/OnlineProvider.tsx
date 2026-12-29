import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAvatar } from '../app/avatar';
import { DIFFICULTY_LABEL } from '../app/labels';
import { useWallet } from '../app/wallet';
import { LevelUpCard } from '../components/Heat';
import { beforeLeave, calledBack, onProgressTaken, refreshSocial, rpc, ringing, setTotals, syncNow, useOnline, type Duel } from './account';
import { RING_MS, answerDuel, canPlay, duelPath, duelSeed, formatOf, gamesLine, heatGames, isPlayed, outcomeOf, resultPair } from './duel';
import { iso } from './names';
import { tableOf } from './table';
import { useCountdown, Versus } from './DuelStage';
import { changePlayer } from './city';
import { keepOn, turnOff } from './push';

/** Keeps the save in the cloud and the friends list fresh, and shows a duel invitation on any screen. */
export function OnlineRuntime() {
  const wallet = useWallet();
  const avatar = useAvatar();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { session, social } = useOnline();
  const signedIn = session !== null;
  setTotals({ stars: wallet.lifetime, avatar });

  const player = session?.id;
  useEffect(changePlayer, [player]);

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

  const busy = pathname.startsWith('/play') || pathname.startsWith('/table');
  const near = pathname === '/friends' || pathname === '/games/battle' || pathname === '/games/versus';
  useEffect(() => {
    if (!signedIn) return;
    const ask = () => document.visibilityState === 'visible' && void refreshSocial().catch(() => undefined);
    ask();
    const timer = window.setInterval(ask, near ? 4_000 : 8_000);
    return () => window.clearInterval(timer);
  }, [signedIn, near]);

  // This phone's notifications: written down for whoever is signed in, and dropped on the way out.
  useEffect(() => {
    if (!signedIn) return;
    void keepOn();
    beforeLeave.current = turnOff;
    const sw = navigator.serviceWorker;
    const onMessage = (e: MessageEvent<{ krazy?: string; hash?: string }>) => {
      if (e.data?.krazy === 'ring') void refreshSocial().catch(() => undefined);
      if (e.data?.krazy === 'open' && e.data.hash?.startsWith('#/')) window.location.hash = e.data.hash;
    };
    sw?.addEventListener('message', onMessage);
    return () => sw?.removeEventListener('message', onMessage);
  }, [signedIn]);

  // Opened from a notification: straight into the room.
  const room = near ? new URLSearchParams(search).get('room') : null;
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!room || !signedIn) return;
    let alive = true;
    void rpc<Duel>('kz_duel', { p_duel: room })
      .then(async (d) => {
        if (d.status === 'invited' && !d.mine) await answerDuel(room, true);
        if (!alive) return;
        if (d.status === 'invited' || d.status === 'playing') navigate(duelPath(d), { replace: true });
        else throw new Error('closed');
      })
      .catch(() => {
        if (!alive) return;
        setClosed(true);
        navigate('/games/battle', { replace: true });
      });
    return () => {
      alive = false;
    };
  }, [room, signedIn, navigate]);

  // A decided match pays each player once, wherever they are, and says who won if they weren't there to see.
  const paid = useRef(new Set<string>());
  const [news, setNews] = useState<readonly Duel[]>([]);
  const { claim, bonusIds, ready, heat, heatDuels } = wallet;
  // The room that is open: a match's board, or a table.
  const watching = `${decodeURIComponent(search)} ${pathname.startsWith('/table/') ? duelSeed(pathname.slice(7)) : ''}`;
  useEffect(() => {
    if (!ready || !social) return;
    for (const d of social.duels) {
      if (!isPlayed(d)) continue;
      const id = `duel:${d.id}`;
      if (bonusIds.has(id) || paid.current.has(id)) continue;
      paid.current.add(id);
      void claim(id, outcomeOf(d, social.me.id).stars, 'duel').then(() => void syncNow());
      if (!watching.includes(duelSeed(d.id))) setNews((n) => [...n, d]);
    }
  }, [ready, social, claim, bonusIds, watching]);

  // And its heat. A rival's level is known only for a match that just ended.
  const heated = useRef(new Set<string>());
  useEffect(() => {
    if (!ready || !social) return;
    const have = new Set(heat.events.map((e) => e.id));
    const fresh = social.duels.filter((d) => isPlayed(d) && !have.has(`duel:${d.id}`) && !heated.current.has(d.id));
    if (!fresh.length) return;
    fresh.forEach((d) => heated.current.add(d.id));
    void heatDuels(
      fresh.map((d) => {
        const at = new Date(d.endedAt ?? d.startAt ?? d.createdAt).getTime();
        const rival = social.friends.find((f) => f.id === d.rival.id);
        return { id: `duel:${d.id}`, at, difficulty: d.difficulty, outcome: outcomeOf(d, social.me.id).mine, quit: d.players[social.me.id]?.gaveUp ?? false, rival: d.rival.id, games: heatGames(d), rivalHeat: Date.now() - at < 600_000 ? (rival?.heat ?? null) : null };
      }),
    ).then(() => syncNow());
  }, [ready, social, heat, heatDuels]);

  const told = news[0];
  if (told && social && !busy) {
    const o = outcomeOf(told, social.me.id);
    const close = () => setNews((n) => n.slice(1));
    return (
      <div className="invite" role="alertdialog" aria-label="תוצאת תחרות">
        <p>
          <b>{o.mine === 'won' ? `ניצחת את ${iso(told.rival.name)}! 🏆` : o.mine === 'lost' ? `הפעם הניצחון של ${iso(told.rival.name)}` : `תיקו מול ${iso(told.rival.name)}`}</b>
          <br />
          {tableOf(told) ? tableOf(told)!.name : `${formatOf(told).name} · אני ${resultPair(told, social.me.id)[0]}, ${iso(told.rival.name)} ${resultPair(told, social.me.id)[1]}`} · <bdi dir="ltr">+{o.stars} ★</bdi> לך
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

  if (closed)
    return (
      <div className="invite" role="alertdialog" aria-label="ההזמנה נסגרה">
        <p>ההזמנה הזו כבר נסגרה. אפשר להזמין בחזרה.</p>
        <button className="k-btn k-btn--primary" onClick={() => setClosed(false)}>
          בסדר
        </button>
      </div>
    );

  // Between games. On the play screen it waits for the result (see Play).
  const party = wallet.levelUp && !busy ? <LevelUpCard /> : null;
  const invite = social?.duels.find((d) => (ringing(d) || calledBack(d)) && canPlay(d));
  if (!invite || room || watching.includes(duelSeed(invite.id))) return party;
  // Another match, offered in the room they are both in: it is on the result card there.
  if (invite.againOf && watching.includes(duelSeed(invite.againOf))) return party;
  return <Ringing key={invite.id} d={invite} onYes={() => navigate(duelPath(invite))} />;
}

/** A friend invites, or said yes and waits, now: over any screen, until answered or until it stops ringing. */
function Ringing({ d, onYes }: { d: Duel; onYes(): void }) {
  const left = useCountdown(new Date((d.mine && d.acceptedAt) || d.createdAt).getTime() + RING_MS);
  const [busy, setBusy] = useState(false);
  const answer = async (yes: boolean) => {
    setBusy(true);
    try {
      if (!yes || !d.mine) await answerDuel(d.id, yes);
      if (yes) onYes();
    } catch {
      // It stays on screen, to try again.
    }
    await refreshSocial().catch(() => undefined);
    setBusy(false);
  };
  if (left === 0) return null;
  return (
    <div className="ring" role="alertdialog" aria-modal="true" aria-label={d.mine ? `${iso(d.rival.name)} בחדר` : `הזמנה למשחק מ${iso(d.rival.name)}`}>
      <div className="ring__card">
        <Versus rival={d.rival} />
        <h2>{d.mine ? `${iso(d.rival.name)} כבר בחדר!` : `${iso(d.rival.name)} מחכה לך!`}</h2>
        <p>
          {tableOf(d) ? `${tableOf(d)!.icon} ${tableOf(d)!.name} · אחד על אחד` : `${formatOf(d).icon} ${formatOf(d).name} · ${gamesLine(d)} · ${DIFFICULTY_LABEL[d.difficulty]}`}
        </p>
        <button className="k-btn k-btn--primary" disabled={busy} onClick={() => void answer(true)}>
          לשחק עכשיו
        </button>
        <button className="k-btn k-btn--secondary" disabled={busy} onClick={() => void answer(false)}>
          לא עכשיו
        </button>
      </div>
    </div>
  );
}
