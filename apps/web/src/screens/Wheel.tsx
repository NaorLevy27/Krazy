import { itemById, PRIZE_ITEMS, WHEEL } from '@krazy/economy';
import { IconBack, IsoThumb, PixelSign, PixelSignAt, PrimaryButton, SecondaryButton } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FIRST, WHEEL_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { useWallet } from '../app/wallet';
import { plus } from '../world/cityText';
import { loadCity, type CityGift } from '../online/city';
import { HelpButton } from '../components/HelpButton';
import { Tour } from '../components/Tour';
import { WalletStars } from '../components/WalletStars';

const R = 140;
const SLICE = 360 / WHEEL.length;
const FILLS = ['#6A2FE0', '#C2268A', '#2A1C70', '#0F8F58', '#6A2FE0', '#C2268A', '#2A1C70', '#B87400'];
const SPIN_MS = 4200;

/** A point on the wheel, degrees clockwise from the top. */
const at = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [Math.cos(a) * r, Math.sin(a) * r] as const;
};

type Outcome = { gift: CityGift; itemId?: string };

/** The daily spin: once a day, free, a small gift. Never a thing to pay for. */
export function Wheel() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const tour = useTour('wheel', true);
  const [turn, setTurn] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  useEffect(() => void loadCity(), []);

  const go = async () => {
    if (spinning) return;
    setOutcome(null);
    const r = await wallet.spin();
    if (!r.ok) return;
    setSpinning(true);
    // Land the slice's middle under the pointer, give or take, after five full turns.
    const jitter = (Math.random() - 0.5) * SLICE * 0.6;
    const target = 360 - (r.slice * SLICE + SLICE / 2) + jitter;
    setTurn((t) => t - (t % 360) + 360 * 5 + target);
    window.setTimeout(() => {
      setSpinning(false);
      setOutcome({ gift: r.gift, itemId: r.itemId });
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
        <h1 className="shop__title">הסיבוב היומי</h1>
        <span className="head-end">
          <HelpButton onClick={tour.start} />
          <WalletStars />
        </span>
      </header>
      <p className="shop__sub">מתנה קטנה כל יום: קצת עץ, קצת אבן, או קישוט מיוחד לעיר</p>

      <div className="wheel__stage">
        <span className="wheel__pointer" aria-hidden="true" />
        <svg
          className="wheel__disc"
          viewBox={`${-R - 6} ${-R - 6} ${2 * R + 12} ${2 * R + 12}`}
          style={{ transform: `rotate(${turn}deg)`, transitionDuration: spinning ? `${SPIN_MS}ms` : '0ms' }}
          aria-hidden="true"
        >
          <circle r={R + 4} fill="#FFC928" />
          {WHEEL.map((s, i) => {
            const [x1, y1] = at(i * SLICE, R);
            const [x2, y2] = at((i + 1) * SLICE, R);
            const [tx, ty] = at(i * SLICE + SLICE / 2, R * 0.66);
            return (
              <g key={i}>
                <path d={`M0 0L${x1} ${y1}A${R} ${R} 0 0 1 ${x2} ${y2}z`} fill={FILLS[i % FILLS.length]} stroke="#0B0726" strokeWidth={2} />
                <g transform={`translate(${tx} ${ty}) rotate(${i * SLICE + SLICE / 2})`}>
                  {s.item ? (
                    <text textAnchor="middle" dominantBaseline="middle" className="wheel__label">
                      🎁
                    </text>
                  ) : (
                    <>
                      <PixelSignAt id={s.wood ? 'wood' : 'stone'} x={-13} y={-24} size={26} />
                      {s.wood > 0 && s.stone > 0 && <PixelSignAt id="stone" x={1} y={-30} size={22} />}
                      <text y={14} textAnchor="middle" dominantBaseline="middle" className="wheel__label">
                        {Math.max(s.wood, s.stone)}
                      </text>
                    </>
                  )}
                </g>
              </g>
            );
          })}
          {WHEEL.map((_, i) => {
            const [x, y] = at(i * SLICE, R - 2);
            return <circle key={`p${i}`} cx={x} cy={y} r={3.2} fill="#FFFFFF" stroke="#0B0726" strokeWidth={1} />;
          })}
          <circle r={26} fill="#0B0726" stroke="#FFC928" strokeWidth={3} />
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
                <span>מחכה בארגז הקישוטים, להציב איפה שרוצים</span>
              </div>
              <SecondaryButton small onClick={() => navigate('/world')}>
                לעיר
              </SecondaryButton>
            </div>
          ) : (
            <div className="wheel__won">
              <b>
                {(['wood', 'stone'] as const)
                  .filter((r) => outcome.gift[r] > 0)
                  .map((r) => (
                    <span key={r}>
                      {plus(outcome.gift[r])} <PixelSign id={r} size={22} />{' '}
                    </span>
                  ))}
              </b>
              <span>כבר בעיר שלך</span>
            </div>
          ))}
      </div>

      <PrimaryButton block className="wheel__go" onClick={() => void go()} disabled={spinning || !wallet.freeSpin}>
        {spinning ? 'מסתובב…' : wallet.freeSpin ? 'לסובב את הסיבוב של היום 🎁' : 'הסיבוב הבא מחר'}
      </PrimaryButton>

      <section className="wheel__prizes" aria-label="הקישוטים המיוחדים">
        <h2 className="shop-kind__name">הקישוטים המיוחדים · אפשר גם לקנות בחנות</h2>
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

      <Tour open={tour.open} steps={tour.first ? FIRST.wheel : WHEEL_TOUR} onClose={tour.close} />
    </div>
  );
}
