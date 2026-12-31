import { useEffect, useRef, useState } from 'react';
import changes from '../app/changes.json';
import { applyUpdate, justUpdated, latest, onUpdateReady } from '../app/update';
import { Sheet } from './Sheet';

/** Read once per start, whichever screen asks first. */
const updated = justUpdated();
let told = false, quietUntil = 0;
const heard = new Set<() => void>(), changed = () => heard.forEach((f) => f());
/** Whether the chip has something to say now, for a place that shows one thing at a time. */
export function useUpdateNews(): boolean {
  const [ready, setReady] = useState(false), [, look] = useState(0);
  useEffect(() => onUpdateReady(() => setReady(true)), []);
  useEffect(() => {
    const f = () => look((n) => n + 1);
    heard.add(f);
    return () => void heard.delete(f);
  }, []);
  return ready ? Date.now() >= quietUntil : updated && !told;
}

/**
 * "There's a new version": one small button with a place of its own at home and in the settings.
 * It lies over nothing, so it takes no tap from anything, and it is not there during a game. What
 * is new opens when it is asked for. After moving to a new version it says so, once.
 */
export function UpdateChip({ wide = false }: { wide?: boolean }) {
  const [ready, setReady] = useState(false), [done, setDone] = useState(updated && !told), [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false), [slow, setSlow] = useState<string | null>(null), stopped = useRef(false);
  const [, look] = useState(0);
  useEffect(() => onUpdateReady(() => setReady(true)), []);
  // Put off, it comes back after a while, also without leaving the screen.
  useEffect(() => {
    if (Date.now() >= quietUntil) return;
    const t = window.setTimeout(() => look((n) => n + 1), quietUntil - Date.now() + 50);
    return () => window.clearTimeout(t);
  });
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
  const close = () => {
    setOpen(false);
    if (!ready) (told = true), setDone(false), changed();
  };
  const later = () => {
    stopped.current = true;
    quietUntil = Date.now() + 20 * 60_000;
    setBusy(false);
    setSlow(null);
    setOpen(false);
    changed();
  };
  const waits = ready && Date.now() >= quietUntil;
  if (!open && !waits && !(done && !ready)) return null;
  const { version, notes } = ready ? latest() : changes;
  return (
    <>
      <button className={`upd ${wide ? 'is-wide' : ''}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span aria-hidden="true">{ready ? '🎁' : '✨'}</span>
        {ready ? (
          <span>
            גרסה חדשה
            <b>לעדכן</b>
          </span>
        ) : (
          <span>
            עודכן ל־{version}
            <b>מה חדש?</b>
          </span>
        )}
      </button>
      <Sheet open={open} onClose={close} label={ready ? 'גרסה חדשה' : 'מה חדש'}>
        <div className="upd__card">
          <h2>{ready ? `🎁 גרסה ${version ?? 'חדשה'} מוכנה` : `✨ מה חדש ב־${version}`}</h2>
          {notes.length > 0 && (
            <ul>
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
          {ready && <p>{slow ?? 'לוקח כמה שניות, וההתקדמות נשמרת.'}</p>}
          <button className="k-btn k-btn--primary" disabled={busy} onClick={() => (ready ? void go() : close())}>
            {!ready ? 'מעולה' : busy ? 'מעדכנים…' : 'לעדכן עכשיו'}
          </button>
          {ready && (
            <button className="k-btn k-btn--secondary" onClick={later}>
              אחר כך
            </button>
          )}
        </div>
      </Sheet>
    </>
  );
}
