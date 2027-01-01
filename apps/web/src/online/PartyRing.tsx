import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { rpc, useOnline } from './account';
import { Face } from './faces';
import { iso } from './names';
import { roomsUp } from '../app/modes';
import { callLine, refreshParties, usePartyNews } from './party';
import { settleParties } from './payParty';

/** Rooms, from anywhere in the app: a friend's call over any screen, and what a game left behind gave. */
export function PartyRing() {
  const { session } = useOnline(), signedIn = session !== null, wallet = useWallet(), { pathname } = useLocation(), navigate = useNavigate(), { calls } = usePartyNews();
  const busy = /^\/(play|table|find|party)(\/|$)/.test(pathname), [no, setNo] = useState<readonly string[]>([]);
  useEffect(() => {
    let last = 0;
    const ask = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < (roomsUp() ? 5_000 : 5 * 60_000)) return;
      last = Date.now();
      void refreshParties().catch(() => undefined);
    };
    const back = () => (roomsUp() && (last = 0), ask());
    ask();
    const t = window.setInterval(ask, 1_000), sw = navigator.serviceWorker;
    window.addEventListener('focus', back);
    sw?.addEventListener('message', back);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('focus', back);
      sw?.removeEventListener('message', back);
    };
  }, [signedIn]);
  const { ready } = wallet, latest = useRef(wallet);
  latest.current = wallet;
  useEffect(() => {
    if (ready && signedIn && !busy) void settleParties(latest.current);
  }, [ready, signedIn, busy]);

  const call = busy ? undefined : calls.find((c) => !no.includes(c.id));
  if (!call) return null;
  return (
    <div className="ring" role="alertdialog" aria-modal="true" aria-label={`${iso(call.name)} ${call.duo ? 'מזמין לקרב' : 'מזמין לחדר'}`}>
      <div className="ring__card">
        <span className="pt__who">
          <Face avatar={call.avatar} full />
        </span>
        <h2>{call.duo ? <>{iso(call.name)} מזמין אותך לקרב!</> : <>{iso(call.name)} פתח חדר!</>}</h2>
        <p>{callLine(call)}</p>
        <button className="k-btn k-btn--primary" onClick={() => navigate(`/party/${call.code}`)}>
          {call.duo ? 'לשחק עכשיו' : 'להיכנס'}
        </button>
        <button className="k-btn k-btn--secondary" onClick={() => (setNo([...no, call.id]), void rpc('kz_party_no', { p_party: call.id }).catch(() => undefined))}>
          לא עכשיו
        </button>
      </div>
    </div>
  );
}
