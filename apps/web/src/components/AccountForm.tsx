import { step as countStep } from '../online/measure';
import { useState, type FormEvent } from 'react';
import { ServerError } from '../online/api';
import { enter, makeCode, sayError, takeOver } from '../online/account';
import { showCode } from './Recovery';

/** Why an account is worth having. */
export function AccountPerks() {
  return (
    <ul className="fr-why">
      <li>⚔️ דו־קרב בכל אחד מהמשחקים: מי פותר ראשון</li>
      <li>🏅 טבלת חריפות בינך לבין החברים</li>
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

/**
 * Opening an account or signing in. Opening one asks a single thing at a time: a name, a username,
 * a password. `onDone` runs once the player is in and the first sync is over.
 */
export function AccountForm({ start = 'up', askName = false, onDone, onError }: { start?: 'in' | 'up'; /** Signing up also asks what to call the player. */ askName?: boolean; onDone?(mode: 'in' | 'up', shownName: string): void; onError?(e: unknown): void }) {
  const [mode, setMode] = useState<'in' | 'up'>(start);
  /** Signing in with the recovery code and a new password. */
  const [lost, setLost] = useState(false);
  const [code, setCode] = useState('');
  const [shown, setShown] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const up = mode === 'up';
  const steps = askName ? (['shown', 'name', 'password'] as const) : (['name', 'password'] as const);
  const at = steps[step]!;
  const last = !up || step === steps.length - 1;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!last) {
      if (at === 'shown' && !name) setName(shown.trim());
      return setStep(step + 1);
    }
    if ((up || lost) && again !== password) return setError('שתי הסיסמאות לא זהות.');
    setBusy(true);
    try {
      const entered = await enter(mode, name, password, lost ? code : undefined);
      if (mode === 'up') countStep('join');
      if (entered === 'conflict') setConflict(true);
      else {
        // The old code was spent, and a new account has none: one is made while the password is fresh.
        const fresh = up || lost ? await makeCode().catch(() => null) : null;
        if (fresh) showCode(fresh, () => onDone?.(mode, shown.trim()));
        else onDone?.(mode, shown.trim());
      }
    } catch (err) {
      setError(sayError(err));
      // The name is what is wrong: back to it, with everything typed so far kept.
      if (up && err instanceof ServerError && (err.code === 'taken' || err.code === 'bad_name')) setStep(steps.indexOf('name' as never));
      onError?.(err);
    }
    setBusy(false);
  };
  const swap = () => {
    setMode(up ? 'in' : 'up');
    setStep(0);
    setError(null);
    setLost(false);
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

  const ready = !up ? name.trim().length >= 2 && password.length >= 8 && (!lost || (code.replace(/[^0-9a-z]/gi, '').length >= 12 && again.length >= 8)) : at === 'shown' ? !!shown.trim() : at === 'name' ? name.trim().length >= 2 : password.length >= 8 && again.length >= 8;
  const username = (
    <input key="username" className="ask__input" value={name} onChange={(e) => setName(e.target.value)} name="username" aria-label="שם משתמש" placeholder="שם משתמש" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} required autoFocus={up} />
  );
  return (
    <form className="ask" onSubmit={(e) => void submit(e)}>
      {up && (
        <div className="ask__steps" role="img" aria-label={`שלב ${step + 1} מתוך ${steps.length}`}>
          {steps.map((x, i) => (
            <i key={x} className={i <= step ? 'is-on' : ''} />
          ))}
        </div>
      )}
      <h1 className="welcome__title">{lost ? 'סיסמה חדשה' : !up ? 'טוב לראות אותך' : at === 'shown' ? 'איך לקרוא לך?' : at === 'name' ? 'שם משתמש' : 'ובוחרים סיסמה'}</h1>
      <p className="welcome__sub">{lost ? 'עם קוד השחזור ששמרת. הוא עובד פעם אחת.' : !up ? 'מתחברים, והכול חוזר.' : at === 'shown' ? 'השם שיופיע במשחק.' : at === 'name' ? 'בלי אימייל. איתו מתחברים, ולפיו חברים מוצאים אותך.' : '8 תווים לפחות. בסוף מקבלים קוד שחזור, למקרה שתישכח.'}</p>
      {up && at === 'shown' && <input key="shown" className="ask__input" value={shown} onChange={(e) => setShown(e.target.value)} name="given-name" aria-label="השם שלך" placeholder="השם שלך" autoComplete="given-name" maxLength={20} required autoFocus />}
      {(!up || at === 'name') && username}
      {lost && <input key="code" className="ask__input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} name="code" aria-label="קוד שחזור" placeholder="XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={20} dir="ltr" required />}
      {(!up || at === 'password') && (
        <>
          {/* So the phone's password keeper files the password under the right name. */}
          {up && <input type="text" name="username" autoComplete="username" value={name} readOnly hidden />}
          <PasswordInput label={lost ? 'סיסמה חדשה' : 'סיסמה'} name="password" value={password} onChange={setPassword} autoComplete={up || lost ? 'new-password' : 'current-password'} />
          {up && password.length > 0 && password.length < 8 && (
            <p className="fr-error" role="status">
              {password.length === 7 ? 'חסר עוד תו אחד' : `חסרים עוד ${8 - password.length} תווים`}. סיסמה צריכה 8 לפחות.
            </p>
          )}
          {(up || lost) && <PasswordInput label="ושוב, לוודא" name="password2" value={again} onChange={setAgain} autoComplete="new-password" />}
        </>
      )}
      {up && at === 'password' && password.length >= 8 && again.length >= password.length && again !== password && !error && (
        <p className="fr-error" role="status">
          שתי הסיסמאות לא זהות.
        </p>
      )}
      {error && (
        <p className="fr-error" role="alert">
          {error}
        </p>
      )}
      <button className="k-btn k-btn--primary ask__go" disabled={busy || !ready}>
        {busy ? 'רגע…' : lost ? 'לשמור ולהיכנס' : !up ? 'להתחבר' : last ? 'להירשם' : 'הלאה'}
      </button>
      {up && step > 0 && (
        <button type="button" className="welcome__skip" onClick={() => (setError(null), setStep(step - 1))}>
          חזרה
        </button>
      )}
      {!up && (
        <button type="button" className="welcome__skip" onClick={() => (setError(null), setPassword(''), setAgain(''), setLost(!lost))}>
          {lost ? 'נזכרתי בסיסמה' : 'שכחתי סיסמה'}
        </button>
      )}
      {(!up || step === 0) && (
        <button type="button" className="welcome__skip" onClick={swap}>
          {up ? 'כבר יש לי חשבון' : 'אין לי חשבון, להרשמה'}
        </button>
      )}
    </form>
  );
}
