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

/** A password box with a button to see what was typed. */
export function PasswordInput({ label, name, value, onChange, autoComplete }: { label: string; name: string; value: string; onChange(v: string): void; autoComplete: string }) {
  const [seen, setSeen] = useState(false);
  return (
    <label>
      {label}
      <span className="pass">
        <input value={value} onChange={(e) => onChange(e.target.value)} name={name} type={seen ? 'text' : 'password'} autoComplete={autoComplete} autoCapitalize="none" autoCorrect="off" spellCheck={false} minLength={8} maxLength={72} required dir="ltr" />
        <button type="button" aria-label={seen ? 'להסתיר את הסיסמה' : 'להראות את הסיסמה'} aria-pressed={seen} onClick={() => setSeen(!seen)}>
          {seen ? '🙈' : '👁️'}
        </button>
      </span>
    </label>
  );
}

/** Opening an account or signing in. `onDone` runs once the player is in and the first sync is over. */
export function AccountForm({ start = 'up', askName = false, onDone, onError }: { start?: 'in' | 'up'; /** Signing up also asks what to call the player. */ askName?: boolean; onDone?(mode: 'in' | 'up', shownName: string): void; onError?(e: unknown): void }) {
  const [mode, setMode] = useState<'in' | 'up'>(start);
  const [name, setName] = useState('');
  const [shown, setShown] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (mode === 'up' && again !== password) return setError('שתי הסיסמאות לא זהות.');
    setBusy(true);
    setError(null);
    try {
      if ((await enter(mode, name, password)) === 'conflict') setConflict(true);
      else onDone?.(mode, shown.trim());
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
            הרשמה
          </button>
          <button type="button" role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'is-on' : ''} onClick={() => setMode('in')}>
            התחברות
          </button>
        </div>
        {mode === 'up' && askName && (
          <label>
            איך לקרוא לך?
            <input value={shown} onChange={(e) => setShown(e.target.value)} name="given-name" autoComplete="given-name" maxLength={20} placeholder="השם שיופיע במשחק" required />
          </label>
        )}
        <label>
          שם משתמש
          <input value={name} onChange={(e) => setName(e.target.value)} name="username" placeholder={mode === 'up' ? 'חברים ימצאו אותך לפיו' : undefined} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} required />
        </label>
        <PasswordInput label="סיסמה" name="password" value={password} onChange={setPassword} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} />
        {mode === 'up' && (
          <>
            <PasswordInput label="הסיסמה שוב" name="password2" value={again} onChange={setAgain} autoComplete="new-password" />
            <small>
              {password && password.length < 8 ? `עוד ${8 - password.length} תווים. ` : again && again !== password ? 'הסיסמאות עוד לא זהות. ' : ''}8 תווים לפחות. אין שחזור סיסמה, אז כדאי לשמור אותה בטלפון.
            </small>
          </>
        )}
        {error && (
          <p className="fr-error" role="alert">
            {error}
          </p>
        )}
        <button className="k-btn k-btn--primary" disabled={busy || name.trim().length < 2 || password.length < 8 || (mode === 'up' && (again.length < 8 || (askName && !shown.trim())))}>
          {busy ? 'רגע…' : mode === 'up' ? 'להירשם' : 'להתחבר'}
        </button>
        {mode === 'up' && <small>מה שכבר צברת במכשיר הזה יעבור לחשבון.</small>}
      </form>
  );
}
