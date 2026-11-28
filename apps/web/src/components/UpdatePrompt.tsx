import { useEffect, useState } from 'react';
import { applyUpdate, onUpdateReady } from '../app/update';

/** "There's a new version" card with a refresh button. Progress is saved after every move. */
export function UpdatePrompt() {
  const [ready, setReady] = useState(false);
  const [later, setLater] = useState(false);
  useEffect(() => onUpdateReady(() => setReady(true)), []);
  if (!ready || later) return null;
  return (
    <div className="update" role="dialog" aria-live="polite" aria-label="גרסה חדשה">
      <span className="update__spark" aria-hidden="true">
        ✦
      </span>
      <div className="update__text">
        <strong>יש גרסה חדשה של Krazy</strong>
        <span>ההתקדמות שלך שמורה</span>
      </div>
      <button className="update__later" onClick={() => setLater(true)}>
        אחר כך
      </button>
      <button className="update__go" onClick={applyUpdate}>
        לרענן
      </button>
    </div>
  );
}
