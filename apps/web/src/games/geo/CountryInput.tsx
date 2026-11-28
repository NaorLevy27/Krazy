import { COUNTRIES, type Country } from '@krazy/geo';
import { useMemo, useState } from 'react';
import './geo.css';

interface Props {
  exclude: readonly string[];
  disabled?: boolean;
  /** Only countries that can be drawn (e.g. on the globe). */
  filter?: (c: Country) => boolean;
  onPick(id: string): void;
}

const clean = (s: string) => s.replace(/[\s\-־׳'"״]/g, '');

/** A Hebrew country search box with suggestions; picking one makes the guess. */
export function CountryInput({ exclude, disabled, filter, onPick }: Props) {
  const [text, setText] = useState('');
  const matches = useMemo(() => {
    const q = clean(text);
    if (!q) return [];
    const pool = COUNTRIES.filter((c) => !exclude.includes(c.id) && (!filter || filter(c)));
    const starts = pool.filter((c) => clean(c.he).startsWith(q));
    const inside = pool.filter((c) => !starts.includes(c) && clean(c.he).includes(q));
    return [...starts, ...inside].slice(0, 5);
  }, [text, exclude, filter]);

  const pick = (id: string) => {
    onPick(id);
    setText('');
  };

  return (
    <div className="geo-in">
      {matches.length > 0 && (
        <ul className="geo-in__list" role="listbox">
          {matches.map((c) => (
            <li key={c.id}>
              <button role="option" onClick={() => pick(c.id)}>
                {c.he}
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        className="geo-in__field"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && matches[0] && pick(matches[0].id)}
        placeholder="שם של מדינה…"
        disabled={disabled}
        enterKeyHint="go"
        autoComplete="off"
        dir="rtl"
      />
    </div>
  );
}
