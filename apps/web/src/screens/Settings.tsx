import { Coins, coinsText } from '../components/Coin';
import { PushCard } from '../online/PushCard';
import { dailyOn, setDaily, usePush } from '../online/push';
import { checkNow } from '../app/update';
import { IconBack } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { updateSettings, useSettings, type ThemeChoice } from '../app/settings';
import { AccountBox } from '../components/AccountBox';
import { UpdateChip } from '../components/UpdatePrompt';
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

type Section = 'profile' | 'account' | 'alerts' | 'look' | 'play' | 'access' | 'backup' | 'more';
const TITLES: Readonly<Record<Section, string>> = { profile: 'פרופיל', account: 'חשבון', alerts: 'התראות', look: 'מראה', play: 'משחק וצליל', access: 'נגישות', backup: 'גיבוי ונתונים', more: 'עזרה' };
const isSection = (s: string | null): s is Section => s !== null && Object.hasOwn(TITLES, s);
const TEXT_SIZE = { normal: 'רגיל', large: 'גדול', xlarge: 'גדול מאוד' } as const;

/**
 * One short screen of sections, each showing what it is set to, and each opening a short screen
 * of its own. Nothing here is a long page to scroll through.
 */
export function Settings() {
  const [params] = useSearchParams();
  const asked = params.get('s');
  const section = isSection(asked) ? asked : null;
  const push = usePush();
  const navigate = useNavigate();
  const settings = useSettings();
  const { session, sync } = useOnline();
  const account = session !== null;
  const [name, setName] = useState(settings.name);
  const [saved, setSaved] = useState(false);

  const wallet = useWallet();
  const [paletteNote, setPaletteNote] = useState<string | null>(null);
  const pickPalette = async (id: string, price: number) => {
    setPaletteNote(null);
    if (!wallet.palettes.has(id)) {
      const r = await wallet.buyPalette(id);
      if (!r.ok) return setPaletteNote(r.reason === 'coins' ? `חסרים ${coinsText(r.missing)} 🪙 לערכה הזאת` : 'אי אפשר לקנות כרגע');
      setPaletteNote(`נקנתה ב־${coinsText(price)} 🪙`);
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
          <h1 className="guide__title">{section ? TITLES[section] : 'הגדרות'}</h1>
        </div>
      </header>

      <div className="settings__list">
        {!section && (
          <>
            <UpdateChip wide />
            <nav className="set" aria-label="הגדרות">
              <Item to="profile" icon="🧑" value={settings.name || 'בלי שם'} />
              <Item to="account" icon="🔑" value={session?.name ?? 'להירשם או להתחבר'} />
              {push !== 'none' && <Item to="alerts" icon="🔔" value={push === 'on' ? 'פועלות' : 'כבויות'} />}
            </nav>
            <nav className="set" aria-label="המשחק">
              <Item to="look" icon="🎨" value={PALETTES.find((x) => x.id === settings.palette)?.name ?? ''} />
              <Item to="play" icon="🔊" value={settings.sound !== false ? 'צליל פועל' : 'צליל כבוי'} />
              <Item to="access" icon="👓" value={`טקסט ${TEXT_SIZE[settings.textSize ?? 'normal']}`} />
            </nav>
            <nav className="set" aria-label="נתונים ועזרה">
              <Item to="backup" icon="☁️" value={!account ? 'רק על המכשיר' : sync === 'offline' || sync === 'error' ? 'ממתין לחיבור' : 'שמור בענן ✓'} />
              <Item to="more" icon="💬" value="מדריך, דיווח" />
            </nav>
            <VersionRow />
          </>
        )}
        {section === 'profile' && (
          <>
            <section className="settings__card">
              <h2>איך לקרוא לך?</h2>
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
              <GenderPicker value={settings.gender} onChange={(gender) => updateSettings({ gender })} />
            </section>
            <section className="settings__card">
              <h2>יום הולדת</h2>
              <p>ביום הזה מחכות באולם שלוש משיכות חינם במקום אחת.</p>
              <BirthdayPicker value={settings.birthday} onChange={(birthday) => updateSettings({ birthday })} />
            </section>
          </>
        )}
        {section === 'account' && (
          <section className="settings__card">
            <AccountBox />
          </section>
        )}
        {section === 'alerts' && <Notifications />}
        {section === 'look' && (
          <>
            <section className="settings__card">
              <h2>תצוגה</h2>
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
              <p>קונים פעם אחת במטבעות, ומחליפים מתי שרוצים.</p>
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
                      <small>{settings.palette === p.id ? 'בשימוש' : owned ? 'שלך' : <Coins n={p.price} />}</small>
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
            <section className="settings__card is-row">
              <h2>צלילים</h2>
              <Toggle on={settings.sound !== false} onChange={(sound) => updateSettings({ sound })} label="צלילים" />
            </section>
            <section className="settings__card is-row">
              <h2>מוזיקת רקע</h2>
              <Toggle on={settings.music !== false} onChange={(music) => updateSettings({ music })} label="מוזיקת רקע" />
            </section>
            <section className="settings__card is-row">
              <h2>רטט</h2>
              <Toggle on={settings.haptics !== false} onChange={(haptics) => updateSettings({ haptics })} label="רטט" />
            </section>
            <section className="settings__card">
              <h2>המלווה במשחקים</h2>
              <Choice
                label="המלווה במשחקים"
                value={settings.pal}
                onChange={(pal) => updateSettings({ pal })}
                options={[
                  { id: 'full', label: 'רגיל' },
                  { id: 'small', label: 'קטן ושקט' },
                  { id: 'off', label: 'בלי' },
                ]}
              />
            </section>
            <section className="settings__card">
              <h2>מקלדת</h2>
              <p>במשחקי המילים.</p>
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
              <p>במשחקים ההגדלה מתונה, ואת הלוח מגדילים בצביטה.</p>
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
              <p>פחות אנימציות, מעברים וקונפטי.</p>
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
                    ? 'הכול שמור על המכשיר, ויעלה לענן כשיהיה חיבור.'
                    : 'ההתקדמות שמורה בחשבון שלך, ומחכה בכל טלפון שמתחברים בו.'}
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
              <h2>לאפס את ההתקדמות</h2>
              <p>מאפס את המטבעות, הבובות, הבגדים, המשחקים וההישגים. השם וההגדרות נשארים. לפני האיפוס נשמר קובץ גיבוי, ליתר ביטחון.</p>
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
              <button className="settings__link" onClick={() => navigate('/me')}>
                🧑 הדמות שלי
              </button>
              <button className="settings__link" onClick={() => navigate('/guide')}>
                📖 איך זה עובד
              </button>
              <button className="settings__link" onClick={() => navigate('/achievements')}>
                🏆 הישגים
              </button>
            </section>
            <section className="settings__card">
              <h2>משהו לא עובד?</h2>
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
      </div>
      <TabBar />
    </div>
  );
}

/** Notifications on this phone: the question while they are off, then what to get. */
function Notifications() {
  const state = usePush();
  const [daily, setDailyShown] = useState(dailyOn);
  if (!useOnline().session)
    return (
      <section className="settings__card">
        <p>התראות מגיעות לחשבון. קודם נרשמים או מתחברים, ב״חשבון״.</p>
      </section>
    );
  if (state !== 'on') return <PushCard />;
  const flip = (on: boolean) => {
    setDailyShown(on);
    setDaily(on).catch(() => setDailyShown(!on));
  };
  return (
    <section className="settings__card is-row">
      <h2>
        התראה יומית
        <small>כל יום ב־10:00. הזמנות מגיעות תמיד.</small>
      </h2>
      <Toggle on={daily} onChange={flip} label="התראה על המשחקים היומיים" />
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

/** One section in the list: what it is, and what it is set to now. */
function Item({ to, icon, value }: { to: Section; icon: string; value: string }) {
  const navigate = useNavigate();
  return (
    <button className="set__row" onClick={() => navigate(`/settings?s=${to}`)}>
      <span aria-hidden="true">{icon}</span>
      <b>{TITLES[to]}</b>
      <small>{value}</small>
      <i aria-hidden="true">‹</i>
    </button>
  );
}

/** Which version this is, and a way to ask for a newer one. */
function VersionRow() {
  const [said, setSaid] = useState<string | null>(null);
  const check = async () => {
    setSaid('בודקים…');
    const r = await checkNow();
    setSaid(r === 'current' ? 'הכי חדשה ✓' : r === 'offline' ? 'אין חיבור' : null);
  };
  return (
    <div className="set settings__version">
      <button className="set__row" onClick={() => void check()}>
        <span aria-hidden="true">🚀</span>
        <b>גרסה {__APP_VERSION__}</b>
        <small role="status">{said ?? 'לבדוק עדכון'}</small>
      </button>
    </div>
  );
}

/** A new GitHub issue, filled in with the version and the device. */
function reportUrl(): string {
  const body = `מה קרה?\n\n\nמה ציפיתי שיקרה?\n\n\n---\nגרסה: ${__APP_VERSION__} (${__BUILD_DATE__})\nמסך: ${location.hash}\nמכשיר: ${navigator.userAgent}`;
  return `https://github.com/NaorLevy27/Krazy/issues/new?title=${encodeURIComponent('דיווח על בעיה')}&body=${encodeURIComponent(body)}`;
}
