import { useState } from 'react';
import type { Gender } from '../app/settings';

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
