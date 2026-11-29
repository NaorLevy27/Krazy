import { itemById, PRIZE_ITEMS, SPIN_PRICE, WHEEL } from '@krazy/economy';
import { IconBack, IsoThumb, PrimaryButton, SecondaryButton } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { WHEEL_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { useWallet } from '../app/wallet';
import { HelpButton } from '../components/HelpButton';
import { Tour } from '../components/Tour';
import { WalletStars } from '../components/WalletStars';

const R = 140;
const SLICE = 360 / WHEEL.length;
const FILLS = ['#F6DFE0', '#E9BFC2', '#FBEEEE', '#C5D6BF', '#F6DFE0', '#E9BFC2', '#FBEEEE', '#F0CF8E'];
const SPIN_MS = 4200;

/** A point on the wheel, degrees clockwise from the top. */
const at = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [Math.cos(a) * r, Math.sin(a) * r] as const;
};

type Outcome = { stars: number; itemId?: string };

/** The wheel of fortune: a free spin a day, then stars for more. Stars back, or a decoration only it gives. */
export function Wheel() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const tour = useTour('wheel', true);
  const [turn, setTurn] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [short, setShort] = useState<number | null>(null);

  const go = async () => {
    if (spinning) return;
    setOutcome(null);
    setShort(null);
    const r = await wallet.spin();
    if (!r.ok) return setShort(r.missing);
    setSpinning(true);
    // Land the slice's middle under the pointer, give or take, after five full turns.
    const jitter = (Math.random() - 0.5) * SLICE * 0.6;
    const target = 360 - (r.slice * SLICE + SLICE / 2) + jitter;
    setTurn((t) => t - (t % 360) + 360 * 5 + target);
    window.setTimeout(() => {
      setSpinning(false);
      setOutcome({ stars: r.stars, itemId: r.itemId });
      void wallet.refresh();
    }, SPIN_MS);
  };

  const prize = outcome?.itemId ? itemById(outcome.itemId) : undefined;
  const counts = new Map<string, number>();
  for (const p of wallet.purchases) counts.set(p.itemId, (counts.get(p.itemId) ?? 0) + 1);

  return (
    <div className="page wheel">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <h1 className="shop__title">גלגל המזל</h1>
        <span className="head-end">
          <HelpButton onClick={tour.start} />
          <WalletStars />
        </span>
      </header>
      <p className="shop__sub">{wallet.freeSpin ? 'סיבוב אחד חינם כל יום' : `כל סיבוב ${SPIN_PRICE} ★. מחר יש שוב סיבוב חינם`}</p>

      <div className="wheel__stage">
        <span className="wheel__pointer" aria-hidden="true" />
        <svg
          className="wheel__disc"
          viewBox={`${-R - 6} ${-R - 6} ${2 * R + 12} ${2 * R + 12}`}
          style={{ transform: `rotate(${turn}deg)`, transitionDuration: spinning ? `${SPIN_MS}ms` : '0ms' }}
          aria-hidden="true"
        >
          <circle r={R + 4} fill="#76564E" />
          {WHEEL.map((s, i) => {
            const [x1, y1] = at(i * SLICE, R);
            const [x2, y2] = at((i + 1) * SLICE, R);
            const [tx, ty] = at(i * SLICE + SLICE / 2, R * 0.66);
            return (
              <g key={i}>
                <path d={`M0 0L${x1} ${y1}A${R} ${R} 0 0 1 ${x2} ${y2}z`} fill={FILLS[i % FILLS.length]} stroke="#FFFFFF" strokeWidth={2} />
                <text x={tx} y={ty} transform={`rotate(${i * SLICE + SLICE / 2} ${tx} ${ty})`} textAnchor="middle" dominantBaseline="middle" className="wheel__label">
                  {s.label}
                </text>
              </g>
            );
          })}
          {WHEEL.map((_, i) => {
            const [x, y] = at(i * SLICE, R - 2);
            return <circle key={`p${i}`} cx={x} cy={y} r={3.2} fill="#F0CF8E" stroke="#76564E" strokeWidth={1} />;
          })}
          <circle r={26} fill="#FFFFFF" stroke="#76564E" strokeWidth={2} />
          <text textAnchor="middle" dominantBaseline="middle" className="wheel__hub">
            ★
          </text>
        </svg>
      </div>

      <div className="wheel__result" role="status" aria-live="polite">
        {outcome &&
          (prize ? (
            <div className="wheel__won is-item">
              <IsoThumb id={prize.id} size={64} />
              <div>
                <b>זכית: {prize.name}!</b>
                <span>מחכה במחסן, להציב איפה שרוצים</span>
              </div>
              <SecondaryButton small onClick={() => navigate('/world')}>
                לעיר
              </SecondaryButton>
            </div>
          ) : outcome.stars ? (
            <div className="wheel__won">
              <b dir="ltr">+{outcome.stars} ★</b>
              <span>{outcome.stars >= 50 ? 'הקופה הגדולה!' : outcome.stars > SPIN_PRICE ? 'יפה!' : outcome.stars === SPIN_PRICE ? 'הכוכבים חזרו' : 'משהו קטן'}</span>
            </div>
          ) : (
            <div className="wheel__won is-miss">
              <b>כמעט!</b>
              <span>בפעם הבאה</span>
            </div>
          ))}
        {short !== null && <p className="wheel__short">חסרים {short} ★ לסיבוב. משחק אחד ויש.</p>}
      </div>

      <PrimaryButton block className="wheel__go" onClick={() => void go()} disabled={spinning}>
        {spinning ? 'מסתובב…' : wallet.freeSpin ? 'סיבוב חינם להיום 🎁' : `לסובב · ${SPIN_PRICE} ★`}
      </PrimaryButton>

      <section className="wheel__prizes" aria-label="הפרסים של הגלגל">
        <h2 className="shop-kind__name">רק מהגלגל</h2>
        <div className="wheel__prize-row">
          {PRIZE_ITEMS.map((p) => {
            const n = counts.get(p.id) ?? 0;
            return (
              <span key={p.id} className={`wheel__prize ${n ? 'is-won' : ''}`}>
                <IsoThumb id={p.id} size={52} />
                <small>{p.name}</small>
                {n > 0 && <i>×{n}</i>}
              </span>
            );
          })}
        </div>
      </section>

      <Tour open={tour.open} steps={WHEEL_TOUR} onClose={tour.close} />
    </div>
  );
}
