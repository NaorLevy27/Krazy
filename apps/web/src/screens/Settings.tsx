import { PushCard } from '../online/PushCard';
import { dailyOn, setDaily, usePush } from '../online/push';
import { checkNow } from '../app/update';
import { IconBack } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateSettings, useSettings, type ThemeChoice } from '../app/settings';
import { useRail } from '../components/useRail';
import { AccountBox } from '../components/AccountBox';
import { TabBar } from '../components/TabBar';
import { BirthdayPicker, GenderPicker } from './Welcome';
import { exportAll, importAll, isBackup, resetAll } from '@krazy/storage';
import { PALETTES } from '@krazy/economy';
import { sayError, startFresh, useOnline } from '../online/account';
import { useWallet } from '../app/wallet';
import { useRef } from 'react';

const THEMES: readonly { id: ThemeChoice; label: string; icon: string }[] = [
  { id: 'light', label: 'לילה בהיר', icon: '☀️' },
  { id: 'dark', label: 'לילה כהה', icon: '🌙' },
  { id: 'system', label: 'לפי המכשיר', icon: '📱' },
];

type Section = 'profile' | 'look' | 'play' | 'access' | 'backup' | 'more';
const SECTIONS: readonly { id: Section; label: string }[] = [
  { id: 'profile', label: 'חשבון' },
  { id: 'look', label: 'מראה' },
  { id: 'play', label: 'משחק' },
  { id: 'access', label: 'נגישות' },
  { id: 'backup', label: 'נתונים' },
  { id: 'more', label: 'עזרה' },
];

export function Settings() {
  const [section, setSection] = useState<Section>('profile');
  const navigate = useNavigate();
  const settings = useSettings();
  const { session, sync } = useOnline();
  const account = session !== null;
  const rail = useRail<HTMLElement>(section);
  const [name, setName] = useState(settings.name);
  const [saved, setSaved] = useState(false);

  const wallet = useWallet();
  const [paletteNote, setPaletteNote] = useState<string | null>(null);
  const pickPalette = async (id: string, price: number) => {
    setPaletteNote(null);
    if (!wallet.palettes.has(id)) {
      const r = await wallet.buyPalette(id);
      if (!r.ok) return setPaletteNote(r.reason === 'stars' ? `חסרים ${r.missing} ★ לערכה הזאת` : 'אי אפשר לקנות כרגע');
      setPaletteNote(`נקנתה ב־${price} ★`);
    }
    updateSettings({ palette: id });
  };
  const file = useRef<HTMLInputElement>(null);
  const [backupNote, setBackupNote] = useState<string | null>(null);
  const download = async () => {
    const blob = new Blob([JSON.stringify(await exportAll())], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `krazy-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setBackupNote('הקובץ נשמר. כדאי לשמור אותו במקום בטוח.');
  };
  const restore = async (f?: File) => {
    if (!f) return;
    try {
      const data: unknown = JSON.parse(await f.text());
      if (!isBackup(data)) return setBackupNote('זה לא קובץ גיבוי של Krazy.');
      if (!window.confirm('לשחזר מהקובץ? מה שיש עכשיו על המכשיר יוחלף.')) return;
      await importAll(data);
      window.location.reload();
    } catch {
      setBackupNote('לא הצלחתי לקרוא את הקובץ.');
    }
  };

  // Starting over: two taps, and a backup file is saved first, just in case.
  const [resetAsk, setResetAsk] = useState(false);
  const startOver = async () => {
    await download();
    await resetAll(['krazy.settings']);
    window.location.hash = '#/';
    window.location.reload();
  };

  const [wiping, setWiping] = useState(false);
  const [wipeNote, setWipeNote] = useState<string | null>(null);
  const wipe = async () => {
    if (!window.confirm('למחוק הכול לתמיד ולהתחיל מההרשמה? אי אפשר לשחזר.')) return;
    setWiping(true);
    setWipeNote(null);
    try {
      await startFresh();
      window.location.hash = '';
      window.location.reload();
    } catch (e) {
      setWipeNote(`${sayError(e)} שום דבר לא נמחק.`);
      setWiping(false);
    }
  };

  const saveName = () => {
    updateSettings({ name: name.trim().slice(0, 20) });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  };

  return (
    <div className="page page--tabs settings">
      <header className="guide__top">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <div>
          <h1 className="guide__title">הגדרות</h1>
          <p className="guide__sub">{account ? 'נשמר גם בחשבון שלך' : 'נשמר על המכשיר הזה'}</p>
        </div>
      </header>

      <nav {...rail} className="shop-tabs settings__tabs" role="tablist" aria-label="הגדרות">
        {SECTIONS.map((t) => (
          <button key={t.id} role="tab" aria-selected={section === t.id} className={section === t.id ? 'is-on' : ''} onClick={() => setSection(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      <div className="settings__list">
        {section === 'profile' && (
          <>
            <section className="settings__card">
              <h2>{account ? 'החשבון שלי' : 'הרשמה והתחברות'}</h2>
              <AccountBox />
            </section>
            <section className="settings__card">
              <h2>איך לקרוא לך?</h2>
              <p>השם יופיע בברכה במסך הבית.</p>
              <form
                className="settings__row"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveName();
                }}
              >
                <input className="city-name__input" value={name} onChange={(e) => setName(e.target.value)} placeholder="השם שלך" maxLength={20} dir="rtl" aria-label="שם" />
                <button type="submit" className="settings__save">
                  {saved ? 'נשמר ✓' : 'לשמור'}
                </button>
              </form>
            </section>
            <section className="settings__card">
              <h2>פנייה</h2>
              <p>בלשון נקבה או זכר: כך יפנו התושבים וההסברים.</p>
              <GenderPicker value={settings.gender} onChange={(gender) => updateSettings({ gender })} />
            </section>
            <section className="settings__card">
              <h2>יום הולדת</h2>
              <p>ביום הזה כל העיירה חוגגת, ומחכה מתנה של כוכבים.</p>
              <BirthdayPicker value={settings.birthday} onChange={(birthday) => updateSettings({ birthday })} />
            </section>
          </>
        )}
        {section === 'look' && (
          <>
            <section className="settings__card">
              <h2>תצוגה</h2>
              <p>Krazy תמיד במראה ארקייד של לילה. אפשר לבחור כמה בהיר.</p>
              <div className="settings__themes" role="radiogroup" aria-label="מצב תצוגה">
                {THEMES.map((t) => (
                  <button key={t.id} role="radio" aria-checked={settings.theme === t.id} className={settings.theme === t.id ? 'is-on' : ''} onClick={() => updateSettings({ theme: t.id })}>
                    <span aria-hidden="true">{t.icon}</span>
                    {t.label}
                  </button>
                ))}
              </div>
            </section>
            <section className="settings__card">
              <h2>ערכות צבע</h2>
              <p>צבעים אחרים לכל האפליקציה. קונים פעם אחת בכוכבים, ומחליפים מתי שרוצים.</p>
              <div className="palettes" role="radiogroup" aria-label="ערכת צבע">
                {PALETTES.filter((p) => !p.prestige || wallet.palettes.has(p.id)).map((p) => {
                  const owned = wallet.palettes.has(p.id);
                  return (
                    <button key={p.id} role="radio" aria-checked={settings.palette === p.id} className={`palette ${settings.palette === p.id ? 'is-on' : ''}`} onClick={() => void pickPalette(p.id, p.price)}>
                      <span className="palette__swatch" aria-hidden="true">
                        {p.swatch.map((c) => (
                          <i key={c} style={{ background: c }} />
                        ))}
                      </span>
                      <b>{p.name}</b>
                      <small>{settings.palette === p.id ? 'בשימוש' : owned ? 'שלך' : `${p.price} ★`}</small>
                    </button>
                  );
                })}
              </div>
              {paletteNote && <p className="settings__note">{paletteNote}</p>}
            </section>
          </>
        )}
        {section === 'play' && (
          <>
            <Notifications />
            <section className="settings__card">
              <h2>צלילים</h2>
              <p>צלילים רכים בארקייד ובמשחקים.</p>
              <Toggle on={settings.sound !== false} onChange={(sound) => updateSettings({ sound })} label="צלילים" />
            </section>
            <section className="settings__card">
              <h2>רטט</h2>
              <p>רטט קצר בטעות ובפתרון, במכשירים שיודעים לרטוט.</p>
              <Toggle on={settings.haptics !== false} onChange={(haptics) => updateSettings({ haptics })} label="רטט" />
            </section>
            <section className="settings__card">
              <h2>מקלדת</h2>
              <p>במשחקי המילים (תשחץ, וורדל, סולם מילים, ריבוע קסם מילולי, חדר בריחה ודארטל): המקלדת של האפליקציה, או המקלדת של הטלפון, עם השפה, הגודל וההשלמות שהתרגלת אליהם.</p>
              <Choice
                value={settings.keyboard ?? 'app'}
                onChange={(keyboard) => updateSettings({ keyboard })}
                options={[
                  { id: 'app', label: 'של האפליקציה' },
                  { id: 'device', label: 'של הטלפון' },
                ]}
                label="מקלדת"
              />
            </section>
          </>
        )}
        {section === 'access' && (
          <>
            <section className="settings__card">
              <h2>גודל טקסט</h2>
              <p>מגדיל את הטקסט בכל המסכים. במסך הבית ובמשחקים ההגדלה מתונה, כדי שהכול ייכנס למסך, ואת הלוח אפשר להגדיל בצביטה.</p>
              <Choice
                value={settings.textSize ?? 'normal'}
                onChange={(textSize) => updateSettings({ textSize })}
                options={[
                  { id: 'normal', label: 'רגיל' },
                  { id: 'large', label: 'גדול' },
                  { id: 'xlarge', label: 'גדול מאוד' },
                ]}
                label="גודל טקסט"
              />
            </section>
            <section className="settings__card">
              <h2>ניגודיות</h2>
              <p>טקסט משני וקווים כהים יותר, לקריאה קלה.</p>
              <Choice
                value={settings.contrast ?? 'normal'}
                onChange={(contrast) => updateSettings({ contrast })}
                options={[
                  { id: 'normal', label: 'רגילה' },
                  { id: 'high', label: 'גבוהה' },
                ]}
                label="ניגודיות"
              />
            </section>
            <section className="settings__card">
              <h2>תנועה</h2>
              <p>פחות אנימציות: בלי קונפטי, מעברים וקפיצות. ״לפי המכשיר״ מכבד את הגדרת הנגישות של הטלפון.</p>
              <Choice
                value={settings.motion ?? 'system'}
                onChange={(motion) => updateSettings({ motion })}
                options={[
                  { id: 'system', label: 'לפי המכשיר' },
                  { id: 'reduce', label: 'מינימום' },
                ]}
                label="תנועה"
              />
            </section>
          </>
        )}
        {section === 'backup' && (
          <>
            <section className="settings__card">
              <h2>גיבוי</h2>
              <p>
                {!account
                  ? 'ההתקדמות שמורה רק על המכשיר הזה. עם חשבון היא נשמרת גם בענן, ובלעדיו כדאי לשמור קובץ.'
                  : sync === 'offline' || sync === 'error'
                    ? 'הכול שמור על המכשיר. השמירה האחרונה בענן לא הצליחה, וננסה שוב כשיהיה חיבור.'
                    : 'ההתקדמות שמורה על המכשיר וגם בחשבון שלך בענן, ומחכה בכל טלפון שמתחברים בו.'}{' '}
                קובץ גיבוי שומר הכול: כוכבים, עיר, משחקים פתוחים והישגים.
              </p>
              <div className="settings__row">
                <button className="settings__save" onClick={() => void download()}>
                  לשמור גיבוי
                </button>
                <button className="settings__save is-quiet" onClick={() => file.current?.click()}>
                  לשחזר מקובץ
                </button>
                <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void restore(e.target.files?.[0])} />
              </div>
              {backupNote && <p className="settings__note">{backupNote}</p>}
            </section>
            {!account && (
            <section className="settings__card">
              <h2>לאפס את העיר והכוכבים</h2>
              <p>מאפס את העיר, הכוכבים, המשחקים, ההישגים והמסע, ומתחילים מפרק 1. השם וההגדרות נשארים. לפני האיפוס נשמר קובץ גיבוי, ליתר ביטחון.</p>
              {resetAsk ? (
                <div className="settings__row">
                  <button className="settings__save is-danger" onClick={() => void startOver()}>
                    כן, לאפס הכול
                  </button>
                  <button className="settings__save is-quiet" onClick={() => setResetAsk(false)}>
                    ביטול
                  </button>
                </div>
              ) : (
                <button className="settings__save is-quiet" onClick={() => setResetAsk(true)}>
                  לאפס ולהתחיל מחדש
                </button>
              )}
            </section>
            )}
            <section className="settings__card">
              <h2>להתחיל הכול מההתחלה</h2>
              <p>
                {account ? `מוחק לתמיד את החשבון ${session!.name}, מה ששמור בענן, החברים והתחרויות, ואת כל מה שעל המכשיר הזה.` : 'מוחק לתמיד את כל מה שעל המכשיר הזה, כולל השם וההגדרות.'} אחר כך חוזרים למסך הראשון, להרשמה. קובץ גיבוי לא נשמר.
              </p>
              <button className="settings__save is-danger" disabled={wiping} onClick={() => void wipe()}>
                {wiping ? 'מוחקים…' : 'למחוק הכול ולהתחיל מההרשמה'}
              </button>
              {wipeNote && <p className="settings__note">{wipeNote}</p>}
            </section>
          </>
        )}
        {section === 'more' && (
          <>
            <section className="settings__card">
              <h2>עוד</h2>
              <button className="settings__link" onClick={() => navigate('/me')}>
                🧑 הדמות שלי
              </button>
              <button className="settings__link" onClick={() => navigate('/house')}>
                🏠 הבית שלי
              </button>
              <button className="settings__link" onClick={() => navigate('/guide')}>
                📖 איך זה עובד
              </button>
              <button className="settings__link" onClick={() => navigate('/world')}>
                🏙️ לשנות את שם העולם (נוגעים בכותרת שבעיר)
              </button>
              <button className="settings__link" onClick={() => navigate('/achievements')}>
                🏆 הישגים
              </button>
            </section>
            <section className="settings__card">
              <h2>משהו לא עובד?</h2>
              <p>פותח דיווח עם פרטי הגרסה והמכשיר, כדי שיהיה קל לתקן.</p>
              <a className="settings__save" href={reportUrl()} target="_blank" rel="noreferrer">
                לדווח על בעיה
              </a>
            </section>
            <section className="settings__card settings__credits">
              <h2>תודות</h2>
              <p>
                רשימות המילים מבוססות על wordfreq של Robyn Speer (רישיון CC BY-SA 4.0). המפות מבוססות על Natural Earth (נחלת הכלל).
              </p>
            </section>
          </>
        )}
        <VersionCard />
      </div>
      <TabBar />
    </div>
  );
}

/** Notifications on this phone: the question while they are off, then what to get. */
function Notifications() {
  const state = usePush();
  const [daily, setDailyShown] = useState(dailyOn);
  if (!useOnline().session || state === 'none') return null;
  if (state !== 'on') return <PushCard />;
  const flip = (on: boolean) => {
    setDailyShown(on);
    setDaily(on).catch(() => setDailyShown(!on));
  };
  return (
    <section className="settings__card">
      <h2>התראה יומית</h2>
      <p>המשחקונים היומיים, כל יום ב־10:00. הזמנות מחברים מגיעות תמיד.</p>
      <Toggle on={daily} onChange={flip} label="התראה על המשחקונים היומיים" />
    </section>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange(v: boolean): void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} className={`settings__toggle ${on ? 'is-on' : ''}`} onClick={() => onChange(!on)}>
      <span className="settings__knob" aria-hidden="true" />
      {on ? 'פועל' : 'כבוי'}
    </button>
  );
}

function Choice<T extends string>({ value, onChange, options, label }: { value: T; onChange(v: T): void; options: readonly { id: T; label: string }[]; label: string }) {
  return (
    <div className="settings__themes" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={value === o.id} className={value === o.id ? 'is-on' : ''} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Which version this is, and a way to ask for a newer one. */
function VersionCard() {
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    setSaid(null);
    const r = await checkNow();
    setBusy(false);
    setSaid(r === 'current' ? 'זו הגרסה הכי חדשה ✓' : r === 'offline' ? 'אין חיבור לאינטרנט כרגע.' : null);
  };
  return (
    <section className="settings__card settings__version">
      <p>
        <b>גרסה {__APP_VERSION__}</b> · {__BUILD_DATE__}
      </p>
      <button className="settings__save is-quiet" disabled={busy} onClick={() => void check()}>
        {busy ? 'בודקים…' : 'לבדוק עדכון'}
      </button>
      {said && (
        <p className="settings__note" role="status">
          {said}
        </p>
      )}
    </section>
  );
}

/** A new GitHub issue, filled in with the version and the device. */
function reportUrl(): string {
  const body = `מה קרה?\n\n\nמה ציפיתי שיקרה?\n\n\n---\nגרסה: ${__APP_VERSION__} (${__BUILD_DATE__})\nמסך: ${location.hash}\nמכשיר: ${navigator.userAgent}`;
  return `https://github.com/NaorLevy27/Krazy/issues/new?title=${encodeURIComponent('דיווח על בעיה')}&body=${encodeURIComponent(body)}`;
}
