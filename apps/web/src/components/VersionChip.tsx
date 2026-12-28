import { useEffect, useState } from 'react';
import { checkNow, onUpdateReady } from '../app/update';

const SAID = { current: 'הכי חדשה ✓', offline: 'אין חיבור' } as const;

/** Always on the home screen: which version this is. A tap looks for a newer one; when there is one, it says so and opens its window. */
export function VersionChip() {
  const [fresh, setFresh] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => onUpdateReady(() => setFresh(true)), []);
  useEffect(() => {
    if (!said || said === 'בודקים…') return;
    const t = window.setTimeout(() => setSaid(null), 2500);
    return () => window.clearTimeout(t);
  }, [said]);
  const look = async () => {
    setSaid('בודקים…');
    const r = await checkNow();
    setSaid(r === 'new' ? null : SAID[r]);
  };
  return (
    <button className={`ver ${fresh ? 'is-new' : ''}`} onClick={() => void look()} aria-live="polite" aria-label={fresh ? 'יש גרסה חדשה, לעדכן' : `גרסה ${__APP_VERSION__}, לבדוק עדכון`}>
      {said ?? (fresh ? '⬆ גרסה חדשה' : `גרסה ${__APP_VERSION__}`)}
    </button>
  );
}
