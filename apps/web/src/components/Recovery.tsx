import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { makeCode, sayError } from '../online/account';
import { ServerError } from '../online/api';
import { PasswordInput } from './AccountForm';
import '../styles/recovery.css';

/* Signing in changes the screen under the form at once, so the code waits here and is shown over any of them. */
let waits: { readonly code: string; done(): void } | null = null;
const heard = new Set<() => void>();
const put = (w: typeof waits) => {
  waits = w;
  heard.forEach((f) => f());
};
export const showCode = (code: string, done: () => void) => put({ code, done });
export function CodeOverlay() {
  const now = useSyncExternalStore((f) => (heard.add(f), () => heard.delete(f)), () => waits);
  if (!now) return null;
  return (
    <div className="rec-over" role="dialog" aria-modal="true" aria-label="קוד שחזור">
      <CodeCard code={now.code} onDone={() => (put(null), now.done())} />
    </div>
  );
}

/** The code, shown once: to copy, or to send to oneself. */
export function CodeCard({ code, onDone }: { code: string; onDone(): void }) {
  const [note, setNote] = useState<string | null>(null);
  const keepIt = async () => {
    const text = `קוד השחזור שלי ב־Krazy: ${code}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else await navigator.clipboard.writeText(text), setNote('הועתק ✓');
    } catch {
      // The sheet was closed: the code is still here.
    }
  };
  return (
    <section className="rec" aria-label="קוד שחזור">
      <h2>קוד השחזור שלך</h2>
      <p>אם תישכח הסיסמה, רק הקוד הזה מחזיר לחשבון. הוא מוצג עכשיו, ולא יוצג שוב.</p>
      <output dir="ltr">{code}</output>
      <button type="button" className="k-btn k-btn--primary" onClick={() => void keepIt()}>
        {note ?? 'לשמור או לשלוח לעצמי'}
      </button>
      <button type="button" className="k-btn k-btn--secondary" onClick={onDone}>
        שמרתי, ממשיכים
      </button>
    </section>
  );
}

/** Making one from the settings: the password first, so a phone left open is not enough. */
export function MakeCode({ name, has, onDone }: { name: string; has: boolean; onDone(): void }) {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (code) return <CodeCard code={code} onDone={onDone} />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setCode(await makeCode(password));
    } catch (err) {
      setError(err instanceof ServerError && ['invalid_credentials', 'invalid_grant'].includes(err.code) ? 'הסיסמה לא נכונה.' : sayError(err));
    }
    setBusy(false);
  };
  return (
    <form className="fr-card" onSubmit={(e) => void submit(e)}>
      <p>{has ? 'קוד חדש מחליף את הקודם.' : 'הקוד מחזיר לחשבון אם הסיסמה תישכח.'}</p>
      <input type="text" name="username" autoComplete="username" value={name} readOnly hidden />
      <PasswordInput label="קודם, הסיסמה שלך" name="current" value={password} onChange={setPassword} autoComplete="current-password" />
      {error && (
        <p className="fr-error" role="alert">
          {error}
        </p>
      )}
      <button className="k-btn k-btn--primary" disabled={busy || password.length < 8}>
        {busy ? 'רגע…' : 'ליצור קוד'}
      </button>
      <button type="button" className="k-btn k-btn--secondary" onClick={onDone}>
        ביטול
      </button>
    </form>
  );
}
