import { useState } from 'react';
import { turnOn, usePush } from './push';

/** One question, one button: a notification when a friend invites. Nothing once it is on. */
export function PushCard({ onDone }: { onDone?(): void }) {
  const state = usePush();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (state === 'on' || state === 'none') return null;
  const ask = async () => {
    setBusy(true);
    setFailed(false);
    try {
      if ((await turnOn()) === 'on') onDone?.();
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };
  return (
    <div className="fr-card push-card">
      <h2>🔔 התראות</h2>
      <p>
        {state === 'install'
          ? 'באייפון התראות עובדות רק מהאפליקציה: בספארי לוחצים על שיתוף, ואז "הוספה למסך הבית", ופותחים משם.'
          : state === 'denied'
            ? 'ההתראות חסומות בטלפון. פותחים אותן בהגדרות הטלפון ← עדכונים ← Krazy.'
            : 'כשמזמינים אותך לשחק עכשיו, ופעם ביום, ב־10:00, כשהמשחקונים היומיים מחכים. וגם כשבנייה בעיר מסתיימת.'}
      </p>
      {state === 'off' && (
        <button type="button" className="k-btn k-btn--primary" disabled={busy} onClick={() => void ask()}>
          {busy ? 'רגע…' : 'להפעיל התראות'}
        </button>
      )}
      {failed && (
        <p className="fr-error" role="alert">
          לא הצלחנו להפעיל כרגע. אפשר לנסות שוב עוד רגע.
        </p>
      )}
    </div>
  );
}
