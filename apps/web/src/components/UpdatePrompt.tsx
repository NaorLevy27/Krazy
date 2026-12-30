import { useEffect, useRef, useState } from 'react';
import changes from '../app/changes.json';
import { opened } from '../app/places';
import { applyUpdate, justUpdated, latest, onUpdateReady } from '../app/update';

/** Read once per start, whichever screen asks first. */
const updated = import.meta.env.VITE_COUNTDOWN_ONLY === '1' ? false : justUpdated();
let told = false;

/** Only at home, or in the settings where it is asked for: never over a game, a match, a machine or anything in the middle. */
const inGame = () => !/^(#?|#\/|#\/settings.*)$/.test(window.location.hash);

/** "There's a new version", what is in it and a button to move to it; and after moving, what is new. Progress is saved after every move. */
export function UpdatePrompt() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(updated && !told);
  const [playing, setPlaying] = useState(inGame);
  useEffect(() => void ((done || ready) && opened()), [done, ready]);
  // A later version opens the window again, also after "not now".
  useEffect(() => onUpdateReady(() => setReady(true)), []);
  useEffect(() => {
    const f = () => setPlaying(inGame());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  // "Not now" holds for a while, not for good.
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
  const later = () => {
    stopped.current = true;
    setBusy(false);
    setSlow(null);
    setReady(false);
    window.setTimeout(() => setReady(true), 20 * 60_000);
  };
  const close = () => {
    told = true;
    setDone(false);
  };

  if (playing || (!ready && !done)) return null;
  const { version, notes } = ready ? latest() : changes;
  return (
    <div className="update" role="dialog" aria-modal="true" aria-label={ready ? 'גרסה חדשה' : 'מה חדש'}>
      <div className="update__card">
        <span className="update__spark" aria-hidden="true">
          {ready ? '🎁' : '✨'}
        </span>
        <h2>{ready ? 'יש גרסה חדשה!' : 'Krazy התעדכן ✓'}</h2>
        <p>{version ? `גרסה ${version}` : 'גרסה חדשה'} · ההתקדמות שלך שמורה</p>
        {notes.length > 0 && (
          <ul>
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
        {ready ? (
          <>
            <button className="k-btn k-btn--primary update__go" disabled={busy} onClick={() => void go()}>
              {busy ? 'מעדכנים…' : 'לעדכן עכשיו'}
            </button>
            {slow && <p role="status">{slow}</p>}
            <button className="k-btn k-btn--secondary update__later" onClick={later}>
              אחר כך
            </button>
          </>
        ) : (
          <button className="k-btn k-btn--primary update__later" onClick={close}>
            יאללה, לשחק
          </button>
        )}
      </div>
    </div>
  );
}
