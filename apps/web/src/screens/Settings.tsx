import { IconBack } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateSettings, useSettings, type ThemeChoice } from '../app/settings';
import { TabBar } from '../components/TabBar';
import { BirthdayPicker, GenderPicker } from './Welcome';

const THEMES: readonly { id: ThemeChoice; label: string; icon: string }[] = [
  { id: 'light', label: 'בהיר', icon: '☀️' },
  { id: 'dark', label: 'כהה', icon: '🌙' },
  { id: 'system', label: 'לפי המכשיר', icon: '📱' },
];

export function Settings() {
  const navigate = useNavigate();
  const settings = useSettings();
  const [name, setName] = useState(settings.name);
  const [saved, setSaved] = useState(false);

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

      <div className="settings__list">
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
          <h2>עוד</h2>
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
      </div>
      <TabBar />
    </div>
  );
}
