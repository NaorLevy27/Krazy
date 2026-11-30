import { PrimaryButton } from '@krazy/ui';
import { useState } from 'react';
import { updateSettings, useSettings, type Gender } from '../app/settings';

export const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Day and month pickers for a birthday. Calls back with "MM-DD" once both are picked, else ''. */
export function BirthdayPicker({ value, onChange }: { value: string; onChange(v: string): void }) {
  const [init] = useState(() => (value ? value.split('-').map(Number) : [0, 0]));
  const [m, setM] = useState(init[0] ?? 0);
  const [d, setD] = useState(init[1] ?? 0);
  const emit = (month: number, day: number) => {
    const fit = month && day ? Math.min(day, DAYS_IN[month - 1]!) : day;
    setM(month);
    setD(fit);
    onChange(month && fit ? `${String(month).padStart(2, '0')}-${String(fit).padStart(2, '0')}` : '');
  };
  return (
    <div className="bday-pick">
      <select aria-label="יום" value={d || ''} onChange={(e) => emit(m, Number(e.target.value))}>
        <option value="">יום</option>
        {Array.from({ length: m ? DAYS_IN[m - 1]! : 31 }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
      <select aria-label="חודש" value={m || ''} onChange={(e) => emit(Number(e.target.value), d)}>
        <option value="">חודש</option>
        {MONTHS.map((name, i) => (
          <option key={name} value={i + 1}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Feminine or masculine address, for everything the town says. */
export function GenderPicker({ value, onChange }: { value: Gender; onChange(g: Gender): void }) {
  return (
    <div className="gender-pick" role="radiogroup" aria-label="איך לפנות">
      {(
        [
          ['f', 'בלשון נקבה', 'בואי נשחק'],
          ['m', 'בלשון זכר', 'בוא נשחק'],
        ] as const
      ).map(([id, label, sample]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} className={value === id ? 'is-on' : ''} onClick={() => onChange(id)}>
          <b>{label}</b>
          <small>״{sample}״</small>
        </button>
      ))}
    </div>
  );
}

/** A full "MM-DD": both parts picked. */
export const fullBirthday = (v: string) => (/^\d\d-\d\d$/.test(v) ? v : '');

/** The first visit: what to call her and when her birthday is. Both can be skipped. */
export function Welcome() {
  const settings = useSettings();
  const [name, setName] = useState(settings.name);
  const [birthday, setBirthday] = useState(settings.birthday);
  const [gender, setGender] = useState<Gender>(settings.gender);

  const done = (save: boolean) =>
    updateSettings(save ? { name: name.trim().slice(0, 20), birthday: fullBirthday(birthday), gender, welcomed: true } : { welcomed: true });

  return (
    <div className="welcome">
      <img className="welcome__logo" src={`${import.meta.env.BASE_URL}brand/logo.webp?v=3`} alt="Krazy" width={900} height={417} decoding="async" />
      <h1 className="welcome__title">ברוכים הבאים</h1>
      <p className="welcome__sub">פאזלים, אתגר יומי ועיר קטנה שבונים בכוכבים. רגע לפני שמתחילים:</p>

      <form
        className="welcome__form"
        onSubmit={(e) => {
          e.preventDefault();
          done(true);
        }}
      >
        <label className="welcome__field">
          <span>איך לקרוא לך?</span>
          <input className="city-name__input" value={name} onChange={(e) => setName(e.target.value)} placeholder="השם שלך" maxLength={20} dir="rtl" autoComplete="given-name" />
        </label>
        <div className="welcome__field">
          <span>איך לפנות?</span>
          <GenderPicker value={gender} onChange={setGender} />
        </div>
        <div className="welcome__field">
          <span>מתי יום ההולדת?</span>
          <BirthdayPicker value={birthday} onChange={setBirthday} />
          <small>ביום הזה כל העיירה תחגוג איתך, ותחכה לך מתנה.</small>
        </div>
        <PrimaryButton block type="submit">
          בואו נתחיל
        </PrimaryButton>
        <button type="button" className="welcome__skip" onClick={() => done(false)}>
          אולי אחר כך
        </button>
      </form>
    </div>
  );
}
