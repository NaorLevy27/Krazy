import { useState, type FormEvent } from 'react';
import { enter, sayError, takeOver } from '../online/account';

/** Why an account is worth having. */
export function AccountPerks() {
  return (
    <ul className="fr-why">
      <li>⚔️ דו־קרב בכל אחד מהמשחקים: מי פותר ראשון</li>
      <li>🏅 טבלת כוכבים בינך לבין החברים</li>
      <li>☁️ ההתקדמות נשמרת, גם אם מחליפים טלפון</li>
    </ul>
  );
}

/** Opening an account or signing in. `onDone` runs once the player is in and the first sync is over. */
export function AccountForm({ onDone, onError }: { onDone?(mode: 'in' | 'up'): void; onError?(e: unknown): void }) {
  const [mode, setMode] = useState<'in' | 'up'>('up');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if ((await enter(mode, name, password)) === 'conflict') setConflict(true);
      else onDone?.(mode);
    } catch (err) {
      setError(sayError(err));
      onError?.(err);
    }
    setBusy(false);
  };

  if (conflict)
    return (
      <section className="fr-card" role="alertdialog" aria-label="התקדמות של מישהו אחר">
        <h2>במכשיר הזה שמור משחק של חשבון אחר</h2>
        <p>כדי שהמשחקים לא יתערבבו, ההתקדמות שעל המכשיר תוחלף בזו של {name.trim()}. מה שהחשבון הקודם שמר בענן נשאר שם.</p>
        <button className="k-btn k-btn--primary" disabled={busy} onClick={() => (setBusy(true), void takeOver().then(() => window.location.reload()))}>
          להחליף ולהמשיך
        </button>
        <button className="k-btn k-btn--secondary" onClick={() => setConflict(false)}>
          לא, להשאיר
        </button>
      </section>
    );

  return (
      <form className="fr-card" onSubmit={(e) => void submit(e)}>
        <div className="fr-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'up'} className={mode === 'up' ? 'is-on' : ''} onClick={() => setMode('up')}>
            חשבון חדש
          </button>
          <button type="button" role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'is-on' : ''} onClick={() => setMode('in')}>
            יש לי חשבון
          </button>
        </div>
        <label>
          שם משתמש
          <input value={name} onChange={(e) => setName(e.target.value)} name="username" autoComplete="username" maxLength={20} required />
        </label>
        <label>
          סיסמה
          <input value={password} onChange={(e) => setPassword(e.target.value)} name="password" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} minLength={8} required dir="ltr" />
        </label>
        {mode === 'up' && <small>8 תווים לפחות. אין שחזור סיסמה במייל, אז כדאי לשמור אותה בטלפון.</small>}
        {error && (
          <p className="fr-error" role="alert">
            {error}
          </p>
        )}
        <button className="k-btn k-btn--primary" disabled={busy || name.trim().length < 2 || password.length < 8}>
          {busy ? 'רגע…' : mode === 'up' ? 'לפתוח חשבון' : 'להתחבר'}
        </button>
        <small>מה שכבר צברת במכשיר הזה יעבור לחשבון.</small>
      </form>
  );
}
