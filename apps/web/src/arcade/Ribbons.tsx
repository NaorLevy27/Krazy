import { krazykAt, readKrazyk, RIBBON_COLORS, ribbonsOf, talentOf, CAMP_GAMES, type Ribbon, type RibbonColor } from '@krazy/economy';
import { useMemo, useState } from 'react';
import { useForms } from '../app/forms';
import { useWallet } from '../app/wallet';
import { Sheet } from '../components/Sheet';
import { KrazykPic } from './KrazykPic';
import '../styles/camp.css';

/** A rosette, in pixels: a pleated ring, its button and two ends. */
export function RibbonPic({ color, icon, size = 40 }: { color: RibbonColor; icon: string; size?: number }) {
  const c = RIBBON_COLORS[color];
  return (
    <span className="rbn" style={{ width: size, height: size * 1.25, '--c': c, fontSize: size * 0.4 } as React.CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 16 20" shapeRendering="crispEdges">
        <path d="M3 10h4v10H5v-2H3zM9 10h4v8h-2v2H9z" fill={c} />
        <path d="M3 10h4v2H3zM9 10h4v2H9z" fill="#120a34" opacity=".4" />
        <path d="M5 0h6v1h2v2h2v2h1v6h-1v2h-2v2h-2v1H5v-1H3v-2H1v-2H0V5h1V3h2V1h2z" fill="#120a34" />
        <path d="M5 1h6v1h2v2h2v7h-2v2h-2v1H5v-1H3v-2H1V4h2V2h2z" fill={c} />
        <path d="M5 4h6v1h1v6h-1v1H5v-1H4V5h1z" fill="#fff8e8" />
      </svg>
      <i>{icon}</i>
    </span>
  );
}
const useRibbons = () => {
  const { purchases } = useWallet();
  return useMemo(() => ribbonsOf(purchases), [purchases]);
};
/** On a card: what this one brought home, and what it is good at. */
export function Ribbons({ of }: { of: string }) {
  const mine = useRibbons().filter((r) => r.key === of), good = CAMP_GAMES.find((g) => g.id === talentOf(of))!;
  return (
    <div className="rbn__row">
      <small>
        {good.icon} הכי אוהב: {good.name}
      </small>
      {mine.length > 0 && <Strip all={mine.slice(0, 8)} />}
    </div>
  );
}
const Strip = ({ all, size = 34 }: { all: readonly Ribbon[]; size?: number }) => (
  <span className="rbn__strip" role="img" aria-label={`${all.length} סרטים`}>
    {all.map((r) => (
      <RibbonPic key={r.id} color={r.color} icon={r.icon} size={size} />
    ))}
  </span>
);
/** Over the shelf: the last ribbons in a line, and behind a tap all of them. */
export function RibbonShelf() {
  const all = useRibbons(), forms = useForms(), { shelf } = useWallet(), [open, setOpen] = useState(false);
  if (!all.length) return null;
  return (
    <>
      <button className="rbn__shelf" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Strip all={all.slice(0, 5)} size={26} />
        <b>{all.length === 1 ? 'סרט אחד' : `${all.length} סרטים`} ממשחקים ותצוגות ‹</b>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label="הסרטים">
        {open && (
          <div className="rbn__all">
            <h2>הסרטים שלנו</h2>
            <ul>
              {all.map((r) => {
                const k = readKrazyk(r.key)!;
                return (
                  <li key={r.id}>
                    <RibbonPic color={r.color} icon={r.icon} size={42} />
                    <span>
                      <b>{r.name}</b>
                      <small>
                        {krazykAt(k.series, k.i).name} · {r.from}
                      </small>
                    </span>
                    <KrazykPic machine={k.series} i={k.i} how={shelf.shining.has(r.key) ? 'shine' : ''} form={forms(r.key)} size={44} mute />
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Sheet>
    </>
  );
}
