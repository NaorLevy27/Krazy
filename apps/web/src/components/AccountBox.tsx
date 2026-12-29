import { useEffect, useState, type FormEvent } from 'react';
import { MakeCode } from './Recovery';
import { changePassword, deleteAccount, hasCode, leave, sayError, useOnline } from '../online/account';
import { ServerError } from '../online/api';
import { AccountForm, PasswordInput } from './AccountForm';

/** The account, wherever it is shown: sign up or in, or who is signed in, a new password, signing out, deleting. */
export function AccountBox() {
  const { session, sync } = useOnline();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(false);
  const [has, setHas] = useState<boolean | null>(null);
  const signed = session !== null;
  useEffect(() => {
    if (signed && !code) void hasCode().then(setHas, () => undefined);
  }, [signed, code]);
  const [note, setNote] = useState<string | null>(null);

  // Signing in brings the account's own name and settings: the app starts again with them.
  if (!session) return <AccountForm onDone={(mode) => mode === 'in' && window.location.reload()} />;

  const out = async () => {
    setBusy(true);
    setNote(null);
    const saved = await leave();
    if (!saved) {
      if (window.confirm('אין חיבור לענן, ומה ששיחקת לאחרונה עוד לא נשמר בחשבון. הוא יישאר על המכשיר הזה. להתנתק בכל זאת?')) await leave(true);
      else return setBusy(false);
    }
    window.location.hash = '';
    window.location.reload();
  };
  const erase = async () => {
    if (!window.confirm('למחוק את החשבון ואת כל מה שנשמר בענן? אי אפשר לשחזר. מה שעל המכשיר הזה נשאר.')) return;
    await deleteAccount().catch((e: unknown) => setNote(sayError(e)));
  };
  return (
    <div className="acc">
      <p>
        שם המשתמש: <b>{session.name}</b>
      </p>
      <small>
        {sync === 'busy' ? 'שומרים בענן…' : sync === 'offline' ? 'אין חיבור. הכול שמור במכשיר ויעלה לענן כשיחזור.' : sync === 'error' ? 'השמירה בענן לא הצליחה. ננסה שוב בקרוב.' : 'ההתקדמות שמורה בענן ✓'}
      </small>
      <small>זה השם שמתחברים איתו, וגם השם שחברים מחפשים.</small>
      {note && (
        <p className="fr-note" role="status">
          {note}
        </p>
      )}
      {open ? (
        <NewPassword name={session.name} onDone={(changed) => (setOpen(false), setNote(changed ? 'הסיסמה הוחלפה ✓' : null))} />
      ) : (
        <button className="k-btn k-btn--secondary" onClick={() => (setNote(null), setOpen(true))}>
          להחליף סיסמה
        </button>
      )}
      {code ? (
        <MakeCode name={session.name} has={has === true} onDone={() => setCode(false)} />
      ) : (
        <button className={`k-btn k-btn--${has === false ? 'primary' : 'secondary'}`} onClick={() => (setNote(null), setCode(true))}>
          {has === false ? '🔑 ליצור קוד שחזור' : 'קוד שחזור חדש'}
        </button>
      )}
      <button className="k-btn k-btn--secondary" disabled={busy} onClick={() => void out()}>
        {busy ? 'שומרים ומתנתקים…' : 'להתנתק'}
      </button>
      <button className="fr-remove" onClick={() => void erase()}>
        למחוק את החשבון
      </button>
    </div>
  );
}

function NewPassword({ name, onDone }: { name: string; onDone(changed: boolean): void }) {
  const [old, setOld] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await changePassword(old, next);
      onDone(true);
    } catch (err) {
      const wrong = err instanceof ServerError && ['invalid_credentials', 'invalid_grant'].includes(err.code);
      setError(wrong ? 'הסיסמה הנוכחית לא נכונה.' : sayError(err));
      setBusy(false);
    }
  };
  return (
    <form className="fr-card" onSubmit={(e) => void submit(e)}>
      <input type="text" name="username" autoComplete="username" value={name} readOnly hidden />
      <PasswordInput label="סיסמה נוכחית" name="current" value={old} onChange={setOld} autoComplete="current-password" />
      <PasswordInput label="סיסמה חדשה" name="new" value={next} onChange={setNext} autoComplete="new-password" />
      <small>8 תווים לפחות.</small>
      {error && (
        <p className="fr-error" role="alert">
          {error}
        </p>
      )}
      <button className="k-btn k-btn--primary" disabled={busy || old.length < 8 || next.length < 8}>
        {busy ? 'רגע…' : 'לשמור סיסמה'}
      </button>
      <button type="button" className="k-btn k-btn--secondary" onClick={() => onDone(false)}>
        ביטול
      </button>
    </form>
  );
}
