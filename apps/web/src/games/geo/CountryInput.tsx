import { COUNTRIES, searchCountries, type Country } from '@krazy/geo';
import { useMemo, useState } from 'react';
import { typedAs } from '../shared/layout';
import './geo.css';

interface Props {
  exclude: readonly string[];
  disabled?: boolean;
  /** Only countries that can be drawn (e.g. on the globe). */
  filter?: (c: Country) => boolean;
  onPick(id: string): void;
}

/** A Hebrew country search box with suggestions; picking one makes the guess. */
export function CountryInput({ exclude, disabled, filter, onPick }: Props) {
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const matches = useMemo(() => searchCountries(text, COUNTRIES.filter((c) => !exclude.includes(c.id) && (!filter || filter(c)))), [text, exclude, filter]);

  const pick = (id: string) => {
    onPick(id);
    setText('');
    setNote('');
  };

  /** Enter guesses only what was clearly meant: the whole name, or the one country left. */
  const enter = () => {
    if (!text.trim()) return;
    const exact = matches.find((m) => m.exact) ?? (matches.length === 1 ? matches[0] : undefined);
    if (exact) return pick(exact.country.id);
    if (matches.length) return setNote('יש כמה אפשרויות. צריך לבחור מהרשימה');
    const used = searchCountries(text).find((m) => m.exact && exclude.includes(m.country.id));
    setNote(used ? `${used.country.he} כבר נוחשה` : 'לא מצאתי מדינה כזאת');
  };
  const empty = text.trim().length >= 2 && matches.length === 0;

  return (
    <div className="geo-in">
      {matches.length > 0 && (
        <ul className="geo-in__list" role="listbox" aria-label="הצעות">
          {matches.map(({ country: c }) => (
            <li key={c.id} role="option" aria-selected={false}>
              <button onClick={() => pick(c.id)}>{c.he}</button>
            </li>
          ))}
        </ul>
      )}
      <p className="geo-in__note" role="status">
        {note || (empty ? 'לא מצאתי מדינה כזאת' : '')}
      </p>
      <input
        className="geo-in__field"
        value={text}
        onChange={(e) => (setText(typedAs(e.target.value, 'he')), setNote(''))}
        onKeyDown={(e) => e.key === 'Enter' && enter()}
        placeholder="שם של מדינה…"
        aria-label="שם של מדינה"
        disabled={disabled}
        enterKeyHint="go"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        dir="rtl"
        lang="he"
      />
    </div>
  );
}
