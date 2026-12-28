import { useEffect, useState } from 'react';
import { applyUpdate, justUpdated, onUpdateReady } from '../app/update';

/** Read once per start, whichever screen asks first. */
const updated = import.meta.env.VITE_COUNTDOWN_ONLY === '1' ? false : justUpdated();
let told = false;

/** "There's a new version" card with a refresh button, and a word after moving to one. Progress is saved after every move. */
export function UpdatePrompt() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(updated && !told);
  // A later version shows the card again, also after "not now".
  useEffect(() => onUpdateReady(() => setReady(true)), []);
  useEffect(() => {
    if (!done) return;
    told = true;
    const t = window.setTimeout(() => setDone(false), 6000);
    return () => window.clearTimeout(t);
  }, [done]);

  // "Not now" holds for a while, not for good.
  const later = () => {
    setReady(false);
    window.setTimeout(() => setReady(true), 20 * 60_000);
  };

  if (!ready && !done) return null;
  return (
    <div className="update" role={ready ? 'dialog' : 'status'} aria-live="polite" aria-label={ready ? 'גרסה חדשה' : undefined}>
      <span className="update__spark" aria-hidden="true">
        ✦
      </span>
      <div className="update__text">
        <strong>{ready ? 'יש גרסה חדשה של Krazy' : 'Krazy התעדכן לגרסה החדשה ✓'}</strong>
        <span>ההתקדמות שלך שמורה</span>
      </div>
      {ready ? (
        <>
          <button className="update__later" disabled={busy} onClick={later}>
            אחר כך
          </button>
          <button className="update__go" disabled={busy} onClick={() => (setBusy(true), void applyUpdate())}>
            {busy ? 'מעדכנים…' : 'לעדכן'}
          </button>
        </>
      ) : (
        <button className="update__later" onClick={() => setDone(false)}>
          סבבה
        </button>
      )}
    </div>
  );
}
