import { krazykAt, othersAt, readKrazyk, ribbonItem, SERIES, SHOWS, STYLES, styleOf, type ShowId, type ShowPick, type Style } from '@krazy/economy';
import { IconBack, type KrazykFace } from '@krazy/ui';
import { useMemo, useRef, useState } from 'react';
import type { CampOne } from '../app/camp';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Confetti } from '../components/Confetti';
import { iso } from '../online/names';
import { KrazykPic } from './KrazykPic';
import { RibbonPic } from './Ribbons';

/*
 * A show at the camp: three choices, a stage, and three judges who look at the style. Each of
 * those on the stage goes home with a title and a ribbon of its own; there is no first and no last.
 */
export function Show({ id, who, others, onEarn, onClose }: { id: ShowId; who: CampOne; others: readonly (CampOne & { of: string | null })[]; onEarn(): void; onClose(): void }) {
  const wallet = useWallet(), show = SHOWS.find((s) => s.id === id)!, name = (key: string) => krazykAt(readKrazyk(key)!.series, readKrazyk(key)!.i).name;
  const [picks, setPicks] = useState<readonly ShowPick[]>([]), [over, setOver] = useState<Style | null>(null), seed = useRef(`${id}:${Date.now()}`);
  // Those who are at the camp come on too; when it is quiet there, two from the garden.
  const cast = useMemo(() => [...others, ...(['s9:2', 's4:1', 's7:3'] as const).filter((k) => k !== who.key && !others.some((o) => o.key === k)).map((key) => ({ key, form: 0 as const, shine: false, of: 'הגן' }))].slice(0, 2), [others, who.key]);
  const rivals = useMemo(() => (over ? othersAt(show, over, seed.current) : []), [over, show]);
  const judges = useMemo(() => {
    const n = [...seed.current].reduce((a, c) => a + c.charCodeAt(0), 0), all = SERIES.slice(0, 9).map((s, i) => ({ series: s.id, i: (n + i) % 6 }));
    return [0, 3, 6].map((x) => all[(n + x) % all.length]!);
  }, []);
  const choose = (p: ShowPick) => {
    const next = [...picks, p];
    sfx.pad(next.length * 2);
    buzz(8);
    setPicks(next);
    if (next.length < show.steps.length) return;
    const style = styleOf(next);
    window.setTimeout(() => {
      setOver(style);
      sfx.reveal('epic');
      void wallet.buyOnce(ribbonItem(id, who.key, style), 0);
      onEarn();
    }, id === 'moves' ? 1_900 : 1_100);
  };
  const again = () => ((seed.current = `${id}:${Date.now()}`), setPicks([]), setOver(null));
  const step = show.steps[picks.length];
  const all = over ? [{ one: { ...who, of: null as string | null }, picks, style: over }, ...rivals.map((r, i) => ({ one: cast[i]!, picks: r.picks, style: r.style }))] : [];
  return (
    <div className="page cmp is-game">
      <header className="cmp__top">
        <button className="icon-btn" onClick={onClose} aria-label="למחנה">
          <IconBack />
        </button>
        <h1>
          {show.icon} {show.name}
        </h1>
      </header>
      {!over ? (
        <div className="shw">
          <Stage show={id} one={who} picks={picks} big />
          <h2 aria-live="polite">{step ? step.ask : 'עולים לבמה…'}</h2>
          <div className="shw__picks">
            {step?.picks.map((p) => (
              <button key={p.id} onClick={() => choose(p)}>
                <span aria-hidden="true">{id === 'moves' ? '🕺' : id === 'photo' && picks.length < 2 ? (picks.length ? '📸' : '🏞️') : p.id}</span>
                {p.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="shw is-over">
          <Confetti pieces={30} balloons={0} />
          <div className="shw__line">
            {all.map((a) => (
              <figure key={a.one.key} className={a.one.key === who.key ? 'is-me' : ''}>
                <Stage show={id} one={a.one} picks={a.picks} />
                <RibbonPic color={STYLES[a.style].color} icon={show.icon} size={40} />
                <figcaption>
                  <b>{STYLES[a.style].name}</b>
                  <small>
                    {name(a.one.key)}
                    {a.one.of && <> של {iso(a.one.of)}</>}
                  </small>
                </figcaption>
              </figure>
            ))}
          </div>
          <ul className="shw__judges" aria-label="השופטים">
            {judges.map((j, i) => (
              <li key={i}>
                <KrazykPic machine={j.series} i={j.i} size={46} face="happy" mute />
                <span>{STYLES[over].says[i % 3]}</span>
              </li>
            ))}
          </ul>
          <button className="k-btn k-btn--primary" onClick={again}>
            עוד תצוגה, בסגנון אחר
          </button>
          <button className="k-btn k-btn--secondary" onClick={onClose}>
            חזרה למחנה
          </button>
        </div>
      )}
    </div>
  );
}

const PLACE: Readonly<Record<string, string>> = { gold: 'linear-gradient(#ffd23f, #b86a00)', candy: 'repeating-linear-gradient(90deg, #ff9ecb 0 14px, #fff0f6 14px 28px)', camp: 'linear-gradient(#ff9d6b, #7a3b00)', jungle: 'linear-gradient(#2f9a63, #0f3d2b)', sky: 'linear-gradient(#5aa9ee, #e8f6ff)' };
/** One on the stage, with whatever was chosen so far. */
function Stage({ show, one, picks, big = false }: { show: ShowId; one: CampOne; picks: readonly ShowPick[]; big?: boolean }) {
  const k = readKrazyk(one.key)!, size = big ? 168 : 84, [a, b, c] = picks.map((p) => p.id);
  const face = (show === 'photo' && b ? b : picks.length === 3 ? 'happy' : '') as KrazykFace, move = show === 'moves' && picks.length ? picks.at(-1)!.id : '';
  return (
    <div className={`stg is-${show} ${big ? 'is-big' : ''}`} style={{ '--s': `${size}px`, ...(show === 'photo' && a ? { background: PLACE[a] } : {}) } as React.CSSProperties}>
      <span className="stg__one">
        <span key={move} className={move ? `won-${move}` : ''}>
          <KrazykPic machine={k.series} i={k.i} how={one.shine ? 'shine' : ''} form={one.form} face={face} size={size} mute />
        </span>
        {show === 'fashion' && (
          <>
            {a && <i className="is-hat">{a}</i>}
            {b && <i className="is-eyes">{b}</i>}
            {c && <i className="is-hand">{c}</i>}
          </>
        )}
      </span>
      {show === 'snack' && a && (
        <span className="stg__dish" aria-hidden="true">
          <i>{a}</i>
          {b && <i>{b}</i>}
          {c && <i>{c}</i>}
        </span>
      )}
      {show === 'photo' && c && [0, 1, 2, 3].map((n) => <i key={n} className={`stg__edge is-${n}`}>{c}</i>)}
    </div>
  );
}
