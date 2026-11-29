import { IconBack } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateSettings, useSettings, type ThemeChoice } from '../app/settings';
import { TabBar } from '../components/TabBar';
import { BirthdayPicker, GenderPicker } from './Welcome';
import { exportAll, importAll, isBackup } from '@krazy/storage';
import { PALETTES } from '@krazy/economy';
import { useWallet } from '../app/wallet';
import { useRef } from 'react';

const THEMES: readonly { id: ThemeChoice; label: string; icon: string }[] = [
  { id: 'light', label: 'בהיר', icon: '☀️' },
  { id: 'dark', label: 'כהה', icon: '🌙' },
  { id: 'system', label: 'לפי המכשיר', icon: '📱' },
];

type Section = 'profile' | 'look' | 'backup' | 'more';
const SECTIONS: readonly { id: Section; label: string }[] = [
  { id: 'profile', label: 'פרופיל' },
  { id: 'look', label: 'מראה' },
  { id: 'backup', label: 'גיבוי' },
  { id: 'more', label: 'עוד' },
];

export function Settings() {
  const [section, setSection] = useState<Section>('profile');
  const navigate = useNavigate();
  const settings = useSettings();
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
          <p className="guide__sub">נשמר על המכשיר הזה</p>
        </div>
      </header>

      <nav className="shop-tabs settings__tabs" role="tablist" aria-label="הגדרות">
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
        {section === 'backup' && (
          <>
            <section className="settings__card">
              <h2>גיבוי</h2>
              <p>ההתקדמות שמורה רק על המכשיר הזה. קובץ גיבוי שומר הכול: כוכבים, עיר, משחקים פתוחים והישגים, ומחזיר אותם בכל מכשיר.</p>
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
