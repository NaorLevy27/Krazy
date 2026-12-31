import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, isKnown, startsWith, type Answers, type Category, type PlacesTable as State } from '../../online/table';
import { typedAs } from '../shared/layout';
import { keyRows } from '../shared/hebrewKeys';
import { useDeviceKeyboard } from '../shared/NativeKeys';
import '../crossword/crossword.css';

const KEYS = keyRows(false);

interface Props {
  t: State;
  me: string;
  them: string;
  rival: string;
  live: boolean;
  left: number;
  onMove(m: object): Promise<unknown>;
}
/** ארץ עיר: writing, then each looks over the other's answers, then the points. */
export function PlacesTable(p: Props) {
  if (p.t.phase === 'write') return <Write key={p.t.round} {...p} />;
  if (p.t.phase === 'check') return <Check key={p.t.round} {...p} />;
  return <Points {...p} />;
}

function Write({ t, me, them, rival, live, left, onMove }: Props) {
  const device = useDeviceKeyboard();
  const [text, setText] = useState<Answers>(t.mine);
  const [at, setAt] = useState<Category>('land');
  const latest = useRef(text);
  latest.current = text;
  const stopped = Boolean(t.done[me]);
  const send = useRef(onMove);
  send.current = onMove;
  // What is written so far is kept on the server as it goes, so time running out loses nothing.
  useEffect(() => {
    if (stopped || !live) return;
    const timer = window.setTimeout(() => void send.current({ answers: latest.current }).catch(() => undefined), 700);
    return () => window.clearTimeout(timer);
  }, [text, stopped, live]);
  const last = left <= 0;
  useEffect(() => {
    if (last && live && !stopped) void send.current({ answers: latest.current }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last]);

  // The letter is there already: whoever starts from the second one gets it for free.
  const put = (c: Category, v: string) => setText((was) => ({ ...was, [c]: (v && !was[c] && v[0] !== t.letter ? t.letter + v : v).slice(0, 24) }));
  const press = (k: string) => {
    if (stopped || !live) return;
    const v = text[at] ?? '';
    put(at, k === 'back' ? v.slice(0, -1) : k === 'space' ? (v && !v.endsWith(' ') ? `${v} ` : v) : v + k);
  };
  const next = () => setAt(CATEGORIES[(CATEGORIES.findIndex((c) => c.id === at) + 1) % CATEGORIES.length]!.id);
  const full = CATEGORIES.filter((c) => startsWith(text[c.id], t.letter)).length;
  return (
    <div className="pl">
      <p className="pl__letter">
        <small>סיבוב {t.round + 1} מתוך 3 · האות</small>
        <b>{t.letter}</b>
      </p>
      {t.done[them] && !stopped && <p className="pl__stop" role="alert">{rival}: סטופ! עוד כמה שניות</p>}
      <ul className="pl__rows">
        {CATEGORIES.map((c) => {
          const v = text[c.id] ?? '';
          const bad = v.length > 1 && !startsWith(v, t.letter);
          return (
            <li key={c.id} className={`${at === c.id && !device ? 'is-on' : ''} ${bad ? 'is-bad' : ''}`}>
              <label htmlFor={`pl-${c.id}`}>{c.name}</label>
              {device ? (
                <input id={`pl-${c.id}`} value={v} disabled={stopped || !live} lang="he" onChange={(e) => put(c.id, typedAs(e.target.value, 'he'))} placeholder={`${t.letter}…`} autoComplete="off" autoCorrect="off" enterKeyHint="next" />
              ) : (
                <button id={`pl-${c.id}`} disabled={stopped} onClick={() => setAt(c.id)}>
                  {v || <i>{t.letter}…</i>}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {stopped ? (
        <p className="tb__turn">מחכים ל{rival}…</p>
      ) : (
        <>
          {!device && (
            <div className="cw__keys" dir="ltr">
              {KEYS.map((row, r) => (
                <div key={r} className="cw__row">
                  {row.map((k) => (
                    <button key={k} className={`cw__key ${k === 'back' ? 'is-wide' : ''}`} onClick={() => press(k)} aria-label={k === 'back' ? 'מחיקה' : k}>
                      {k === 'back' ? '⌫' : k}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
          <div className="pl__foot">
            <button className="k-btn k-btn--primary" disabled={!live || full < 3} onClick={() => void onMove({ answers: text, stop: true }).catch(() => undefined)}>
              סטופ! ✋
            </button>
            {!device && (
              <>
                <button className="k-btn k-btn--secondary" onClick={() => press('space')}>
                  רווח
                </button>
                <button className="k-btn k-btn--secondary" onClick={next}>
                  הבא ↓
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Check({ t, me, rival, onMove }: Props) {
  const [out, setOut] = useState<readonly Category[]>([]);
  const theirs = t.theirs ?? {};
  const ready = Boolean(t.ready[me]);
  return (
    <div className="pl">
      <p className="pl__letter">
        <small>התשובות של {rival} · האות</small>
        <b>{t.letter}</b>
      </p>
      <ul className="pl__rows is-check">
        {CATEGORIES.map((c) => {
          const v = theirs[c.id]?.trim() ?? '';
          const fits = startsWith(v, t.letter);
          const known = fits && isKnown(c.id, v);
          const struck = out.includes(c.id);
          return (
            <li key={c.id} className={struck || (v && !fits) ? 'is-out' : ''}>
              <span>{c.name}</span>
              <b>{v || '—'}</b>
              {!v ? null : !fits ? (
                <small>לא באות {t.letter}</small>
              ) : known ? (
                <small className="is-ok">✓ נכון</small>
              ) : (
                <button className="k-btn k-btn--secondary" disabled={ready} aria-pressed={struck} onClick={() => setOut(struck ? out.filter((x) => x !== c.id) : [...out, c.id])}>
                  {struck ? 'בעצם כן' : 'לא נכון'}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="tb__note">✓ נכון: מופיע ברשימות של המשחק. בשאר מחליטים אתם.</p>
      <button className="k-btn k-btn--primary fr-go" disabled={ready} onClick={() => void onMove({ reject: out, ready: true }).catch(() => undefined)}>
        {ready ? `מחכים ל${rival}…` : 'לאשר את התשובות'}
      </button>
    </div>
  );
}

function Points({ t, me, them, rival }: Props) {
  const r = t.log[t.log.length - 1];
  if (!r) return null;
  const cell = (who: string, c: Category) => (
    <td>
      <span>{r.answers[who]?.[c] || '—'}</span>
      <b className={r.points[who]?.[c] ? '' : 'is-zero'}>{r.points[who]?.[c] ?? 0}</b>
    </td>
  );
  return (
    <div className="pl">
      <p className="pl__letter">
        <small>סיבוב {t.log.length} מתוך 3 · האות</small>
        <b>{r.letter}</b>
      </p>
      <table className="pl__points">
        <thead>
          <tr>
            <td />
            <th scope="col">אני</th>
            <th scope="col">{rival}</th>
          </tr>
        </thead>
        <tbody>
          {CATEGORIES.map((c) => (
            <tr key={c.id}>
              <th scope="row">{c.name}</th>
              {cell(me, c.id)}
              {cell(them, c.id)}
            </tr>
          ))}
          <tr className="is-total">
            <th scope="row">סך הכול</th>
            <td>{t.totals[me]}</td>
            <td>{t.totals[them]}</td>
          </tr>
        </tbody>
      </table>
      {t.phase === 'between' && <p className="tb__turn">עוד רגע האות הבאה…</p>}
    </div>
  );
}
