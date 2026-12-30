import { useEffect, useRef, useState } from 'react';
import changes from '../app/changes.json';
import { applyUpdate, justUpdated, latest, onUpdateReady } from '../app/update';

/** Read once per start, whichever screen asks first. */
const updated = import.meta.env.VITE_COUNTDOWN_ONLY === '1' ? false : justUpdated();
let told = false;

/** Only at home, or in the settings where it is asked for: never over a game, a match, a machine or anything in the middle. */
const quietPlace = () => /^(#?|#\/|#\/settings.*)$/.test(window.location.hash);
/** How long "it was updated" stays by itself. */
const STAYS = 9_000;

/**
 * "There's a new version": a small note over the tabs that takes nothing over. What is in it opens
 * on a tap, and the ✕ puts it off. After moving to a new version, the same note says what is new.
 */
export function UpdatePrompt() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(updated && !told);
  const [open, setOpen] = useState(false);
  const [here, setHere] = useState(quietPlace);
  // A later version brings the note again, also after ✕.
  useEffect(() => onUpdateReady(() => setReady(true)), []);
  useEffect(() => {
    const f = () => setHere(quietPlace());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  const close = () => {
    told = true;
    setDone(false);
    setOpen(false);
  };
  useEffect(() => {
    if (!done || ready || open || !here) return;
    const t = window.setTimeout(close, STAYS);
    return () => window.clearTimeout(t);
  }, [done, ready, open, here]);

  const stopped = useRef(false);
  const [slow, setSlow] = useState<string | null>(null);
  const go = async () => {
    stopped.current = false;
    setBusy(true);
    setSlow(null);
    const t = window.setTimeout(() => setSlow('עוד רגע, מורידים את הגרסה…'), 5000);
    const r = await applyUpdate(() => stopped.current);
    window.clearTimeout(t);
    if (r === 'slow') {
      setSlow('החיבור חלש כרגע. אפשר לנסות שוב.');
      setBusy(false);
    }
  };
  // "Not now" holds for a while, not for good.
  const later = () => {
    stopped.current = true;
    setBusy(false);
    setSlow(null);
    setOpen(false);
    setReady(false);
    window.setTimeout(() => setReady(true), 20 * 60_000);
  };

  if (!here || (!ready && !done)) return null;
  const { version, notes } = ready ? latest() : changes;
  return (
    <aside className="update" role="status" aria-label={ready ? 'גרסה חדשה' : 'מה חדש'}>
      <button className="update__what" aria-expanded={open} disabled={!notes.length} onClick={() => setOpen(!open)}>
        <i aria-hidden="true">{ready ? '🎁' : '✨'}</i>
        <span>
          <b>{ready ? `גרסה ${version ?? 'חדשה'} מוכנה` : `עודכן לגרסה ${version}`}</b>
          <small>{slow ?? (notes.length ? (open ? 'לסגור' : 'מה חדש?') : 'ההתקדמות שמורה')}</small>
        </span>
      </button>
      {ready && (
        <button className="update__go" disabled={busy} onClick={() => void go()}>
          {busy ? 'מעדכנים…' : 'לעדכן'}
        </button>
      )}
      <button className="update__later" onClick={ready ? later : close} aria-label={ready ? 'לא עכשיו' : 'סגירה'}>
        ✕
      </button>
      {open && (
        <ul>
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </aside>
  );
}
