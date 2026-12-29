import { city as rules, CITY, isCityKind, tierOf, type CityKind, type CityResource, type CityTarget } from '@krazy/economy';
import { IconStar, IsoThumb, PixelSign, PrimaryButton, SecondaryButton } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { collectCity, startWork, tradeCity, useCity, useCityNow } from '../online/city';
import { brief, clock, conditions, districtName, gains, lasts, num, opensAt, RESOURCE, targetName, workName } from './cityText';

const REFUSED: Record<string, string> = {
  offline: 'אין חיבור לשרת. שום דבר לא ירד, אפשר לנסות שוב',
  worker: 'כל הפועלים עסוקים כרגע',
  stars: 'חסרים כוכבים. עוד משחק והם כאן',
  wood: 'חסר עץ',
  stone: 'חסרה אבן',
  hall: 'קודם העירייה צריכה לעלות רמה',
  needs: 'עוד משהו בעיר צריך להיבנות קודם',
  stale: 'העיר כבר התקדמה ממכשיר אחר',
  max: 'זו הרמה הגבוהה ביותר',
};

interface Props {
  target: CityTarget;
  /** The building stands on the map: it can be moved from here. */
  onMove?(): void;
  /** A new building: choose where it stands. */
  onPlace(kind: CityKind): void;
  /** To another building, from a condition. */
  onOpen(target: CityTarget): void;
  onClose(): void;
  onSay(text: string): void;
  onCollect(kind: CityKind): void;
}

/** One building, or the next district: what it does, what its next level takes, and one thing to do. */
export function CityCard({ target, onMove, onPlace, onOpen, onClose, onSay, onCollect }: Props) {
  const { city, link } = useCity();
  const wallet = useWallet();
  const navigate = useNavigate();
  const now = useCityNow();
  const [busy, setBusy] = useState(false);
  if (!city) return null;

  const kind = target !== 'land' ? target : null;
  const b = kind ? CITY.buildings[kind] : null;
  const level = kind ? rules.levelOf(city, kind) : city.land;
  const next = level + 1;
  const price = rules.priceOf(target, next);
  const job = city.jobs.find((j) => j.target === target);
  const no = price ? rules.obstacles(city, target, wallet.stars) : [];
  const short = { stars: (price?.stars ?? 0) - wallet.stars, wood: (price?.wood ?? 0) - city.wood, stone: (price?.stone ?? 0) - city.stone };
  const needs = conditions(city, target);
  const unmet = needs.filter((n) => !n.met);
  const haul = kind ? rules.haulOf(city, kind, now) : null;
  const isNew = kind !== null && level === 0;
  const free = Math.min(...city.jobs.map((j) => j.end)) - now;
  const room = rules.storageOf(city);

  const go = async () => {
    if (busy || !price) return;
    if (kind && isNew) return onPlace(kind);
    setBusy(true);
    const r = await startWork(target, next);
    setBusy(false);
    if (r.ok) {
      sfx.hit();
      onSay(target === 'land' ? `הפועלים יצאו אל ${districtName(next)}` : `${b!.name}: השדרוג התחיל`);
      onClose();
    } else onSay(REFUSED[r.reason] ?? 'משהו השתבש. אפשר לנסות שוב');
  };

  return (
    <div className="ccard">
      <header className="ccard__head">
        <span className="ccard__art" aria-hidden="true">
          {kind ? <IsoThumb id={kind} size={86} level={tierOf(kind, Math.max(1, level))} /> : <PixelSign id="land" size={64} />}
        </span>
        <div>
          <h2>{targetName(target, next)}</h2>
          <p className="ccard__level">{kind ? (level ? `${b!.stages ? b!.stages[level - 1] : `רמה ${level}`}${price ? '' : ' · הגבוהה ביותר'}` : 'עוד לא נבנה') : `שכונה מספר ${next + 1}`}</p>
          <p>{b ? b.blurb : 'עוד מקום לבנות, קישוטים חדשים בחנות ועוד מקום במחסן'}</p>
        </div>
      </header>

      {haul && (
        <Producer kind={kind!} now={now} onCollect={() => onCollect(kind!)} />
      )}
      {kind === 'warehouse' && (
        <p className="ccard__how">
          <span>
            <PixelSign id="wood" size={18} /> עץ מהמנסרה
          </span>
          <span>
            <PixelSign id="stone" size={18} /> אבן מהמכרה
          </span>
          <small>בהם בונים ומשדרגים מבנים, יחד עם כוכבים ממשחקים. הם נערמים לבד, גם כשהאפליקציה סגורה, וצריך רק לאסוף.</small>
        </p>
      )}
      {kind === 'warehouse' && (
        <div className="ccard__stock">
          {(['wood', 'stone'] as const).map((r) => (
            <Meter key={r} resource={r} value={city[r]} max={room} label={`${num(city[r])} מתוך ${num(room)}`} />
          ))}
        </div>
      )}
      {b?.people && <Homes kind={kind!} />}
      {kind === 'market' && level > 0 && <Market onSay={onSay} />}

      {job ? (
        <div className="ccard__job">
          <b>{level ? `עולה לרמה ${job.level}` : target === 'land' ? 'הפועלים מפנים את השטח' : 'בבנייה'}</b>
          <span className="ccard__bar">
            <span style={{ width: `${Math.min(100, ((now - job.start) / Math.max(1, job.end - job.start)) * 100)}%` }} />
          </span>
          <span className="ccard__clock">{clock(job.end - now)}</span>
          <small>ממשיך גם כשהאפליקציה סגורה</small>
        </div>
      ) : price ? (
        <section className="ccard__next">
          <h3>
            <span>{isNew ? 'מה זה נותן' : target === 'land' ? 'כדי לפתוח' : b?.stages ? b.stages[next - 1] : `רמה ${next}`}</span>
            {kind && kind !== 'hall' && <b>{gains(city, kind)}</b>}
            {kind === 'hall' && <b>פותחת: {opensAt(next).join(', ')}</b>}
          </h3>
          {(kind === 'hall' ? needs.length > 0 : unmet.length > 0) && (
            <ul className="ccard__needs">
              {needs.map((n) => (
                <li key={n.text} className={n.met ? 'is-met' : ''}>
                  <button onClick={() => !n.met && onOpen(n.target)} disabled={n.met}>
                    {n.met ? '✓' : '🔒'} {n.text}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="ccard__price" aria-label="מחיר">
            <Cost icon={<IconStar size={15} />} value={price.stars} short={short.stars} name="כוכבים" />
            {price.wood > 0 && <Cost icon={<PixelSign id="wood" />} value={price.wood} short={short.wood} name="עץ" />}
            {price.stone > 0 && <Cost icon={<PixelSign id="stone" />} value={price.stone} short={short.stone} name="אבן" />}
            <span className="ccard__cost">
              <PixelSign id="clock" />
              <b>{lasts(price.seconds * 1000)}</b>
            </span>
          </div>
          {link !== 'ready' ? (
            <p className="ccard__why">{link === 'loading' ? 'רגע, מתחברים לעיר…' : 'אין חיבור כרגע. העיר ממשיכה לייצר, ואפשר לבנות כשחוזרים'}</p>
          ) : unmet.length > 0 ? (
            <SecondaryButton block onClick={() => onOpen(unmet[0]!.target)}>
              קודם: {unmet[0]!.text}
            </SecondaryButton>
          ) : no.includes('stars') ? (
            <PrimaryButton block onClick={() => navigate('/games/casual')}>
              חסרים {short.stars} ★ · לשחק
            </PrimaryButton>
          ) : no.includes('worker') ? (
            <p className="ccard__why">
              <PixelSign id="worker" /> {city.jobs.length === 1 ? 'הפועל עסוק' : 'כל הפועלים עסוקים'}, פנוי בעוד {clock(free)}
            </p>
          ) : no.length ? (
            <p className="ccard__why">{Wait(city, short, now)}</p>
          ) : (
            <PrimaryButton block onClick={() => void go()} disabled={busy}>
              {busy ? 'רגע…' : isNew ? 'לבחור מקום ולבנות' : target === 'land' ? workName('land', next) : b?.stages ? `לשדרג ל${b.stages[next - 1]}` : `לשדרג לרמה ${next}`}
            </PrimaryButton>
          )}
        </section>
      ) : null}

      {(onMove || (kind === 'museum' && level > 0) || (kind === 'observatory' && level > 0)) && (
        <footer className="ccard__more">
          {onMove && <button onClick={onMove}>להזיז</button>}
          {kind === 'museum' && level > 0 && <button onClick={() => navigate('/museum')}>להיכנס למוזיאון</button>}
          {kind === 'observatory' && level > 0 && <button onClick={() => navigate('/progress')}>להסתכל בטלסקופ</button>}
        </footer>
      )}
    </div>
  );
}

function Cost({ icon, value, short, name }: { icon: JSX.Element; value: number; short: number; name: string }) {
  return (
    <span className={`ccard__cost ${short > 0 ? 'is-short' : ''}`} aria-label={`${value} ${name}${short > 0 ? `, חסרים ${short}` : ''}`}>
      {icon}
      <b>{num(value)}</b>
      {short > 0 && <small>חסר {brief(short)}</small>}
    </span>
  );
}

function Meter({ resource, value, max, label }: { resource: CityResource; value: number; max: number; label: string }) {
  return (
    <div className={`ccard__meter is-${resource} ${value >= max ? 'is-full' : ''}`}>
      <PixelSign id={resource} />
      <span className="ccard__bar">
        <span style={{ width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%` }} />
      </span>
      <small>{label}</small>
    </div>
  );
}

/** When the missing materials will be there, at the present pace. */
function Wait(city: Parameters<typeof rules.waiting>[0], short: { wood: number; stone: number }, now: number): string {
  const parts = (['wood', 'stone'] as const).filter((r) => short[r] > 0).map((r) => {
    const from = r === 'wood' ? 'mill' : 'quarry';
    // Both of them, when there are two.
    const both = [from, `${from}2`] as CityKind[];
    const left = short[r] - both.reduce((n, k) => n + (rules.haulOf(city, k, now)?.amount ?? 0), 0);
    if (rules.levelOf(city, from) === 0) return `${CITY.buildings[from].name} תייצר ${RESOURCE[r]}`;
    return left <= 0 ? `ה${RESOURCE[r]} מחכה ב${CITY.buildings[from].name.slice(1)}, רק לאסוף` : `חסר ${num(short[r])} ${RESOURCE[r]}: עוד בערך ${lasts((left / both.reduce((n, k) => n + rules.rateOf(city, k), 0)) * 3_600_000)}`;
  });
  return parts.join(' · ');
}

function Producer({ kind, now, onCollect }: { kind: CityKind; now: number; onCollect(): void }) {
  const { city, link } = useCity();
  if (!city) return null;
  const haul = rules.haulOf(city, kind, now)!;
  const cap = Math.round(rules.capacityOf(city, kind));
  const held = Math.floor(rules.waiting(city, kind, now) + 1e-6);
  const full = rules.fullIn(city, kind, now);
  return (
    <section className="ccard__make">
      <Meter resource={haul.resource} value={held} max={cap} label={`${num(held)} מתוך ${num(cap)}`} />
      <p>
        {num(rules.rateOf(city, kind))} לשעה · {full ? `מלא בעוד ${lasts(full)}` : 'מלא, הייצור מחכה לאיסוף'}
      </p>
      <PrimaryButton block onClick={onCollect} disabled={haul.amount < 1 || link !== 'ready'}>
        {haul.amount < 1 ? (held < 1 ? 'עוד אין מה לאסוף' : 'המחסן מלא') : `לאסוף ${num(haul.amount)} ${RESOURCE[haul.resource]}`}
      </PrimaryButton>
      {haul.partly && haul.amount > 0 && <small>זה מה שיש לו מקום במחסן. השאר יחכה כאן.</small>}
    </section>
  );
}

/** Who lives here, who still waits, and what the home grows into. */
function Homes({ kind }: { kind: CityKind }) {
  const { city } = useCity();
  if (!city) return null;
  const b = CITY.buildings[kind];
  const level = rules.levelOf(city, kind);
  const { housed, waiting } = rules.peopleOf(city);
  return (
    <section className="homes">
      <p className="homes__sum">
        <span>
          גרים בבתים <b>{housed}</b>
        </span>
        <span>{waiting ? <>מחכים לבית <b>{waiting}</b></> : 'לכולם יש בית 💛'}</span>
      </p>
      <ol className="homes__stages">
        {b.stages!.map((name, i) => (
          <li key={name} className={i + 1 === level ? 'is-on' : i + 1 < level ? 'is-past' : ''}>
            <IsoThumb id={kind} size={52} level={i + 1} />
            {name}
            <small>{b.people![i]} דיירים</small>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Wood for stone, or stone for wood, up to a day's trade. */
function Market({ onSay }: { onSay(text: string): void }) {
  const { city, link } = useCity();
  const [give, setGive] = useState<CityResource>('wood');
  const [busy, setBusy] = useState(false);
  if (!city) return null;
  const take: CityResource = give === 'wood' ? 'stone' : 'wood';
  const { left } = rules.tradeOf(city, give, 0);
  const amounts = [200, 1000, 5000].filter((n) => n < left).concat(left > 0 ? [left] : []).slice(-3);
  const swap = async (n: number) => {
    setBusy(true);
    const got = await tradeCity(give, n);
    setBusy(false);
    if (got) {
      sfx.coin();
      onSay(`${num(n)} ${RESOURCE[give]} הפכו ל־${num(got)} ${RESOURCE[take]}`);
    } else onSay('ההחלפה לא יצאה לפועל');
  };
  return (
    <section className="ccard__market">
      <button className="ccard__swap" onClick={() => setGive(take)} aria-label={`מחליפים ${RESOURCE[give]} ב${RESOURCE[take]}. נגיעה הופכת`}>
        <PixelSign id={give} size={24} /> <span aria-hidden="true">←</span> <PixelSign id={take} size={24} /> <small>להפוך</small>
      </button>
      {left > 0 ? (
        <div className="ccard__deals">
          {amounts.map((n) => {
            const { get } = rules.tradeOf(city, give, n);
            return (
              <button key={n} disabled={!get || busy || link !== 'ready'} onClick={() => void swap(n)}>
                {num(n)} ← <b>{get ? num(get) : '–'}</b>
              </button>
            );
          })}
        </div>
      ) : (
        <p>הסחר להיום נגמר. מחר השוק נפתח שוב.</p>
      )}
    </section>
  );
}

/** Collects, with a sound. Null when the server did not answer. */
export async function collectFrom(kind?: CityKind) {
  const hauls = await collectCity(kind);
  if (hauls?.length) sfx.coin();
  return hauls;
}

export const isWorks = isCityKind;
