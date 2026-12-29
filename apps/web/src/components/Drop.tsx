import { DROP_ODDS, DROP_ORDER, DROP_PRIZE, dropSteps, RARITY_LABEL, type DropRarity } from '@krazy/economy';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAvatar } from '../app/avatar';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { useWallet, type Gift } from '../app/wallet';
import { AvatarArt } from '../world/AvatarArt';
import { Coins } from './Coin';
import '../styles/trail.css';

/** A drop of heat that waits, wherever it is met. Nothing when there is none. */
export function DropChip({ className = '' }: { className?: string }) {
  const { drops } = useWallet();
  const [open, setOpen] = useState<string | null>(null);
  if (!drops.length && !open) return null;
  return (
    <>
      <button className={`drop-chip ${className}`} onClick={() => setOpen(drops[0] ?? null)}>
        <span aria-hidden="true">🌶️</span> טיפת חריפות{drops.length > 1 && ` ×${drops.length}`}
      </button>
      {open && <Drop key={open} id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

type Found = Gift & { readonly rarity: DropRarity };

/** Three taps: each cracks it a little more, and may turn it into something rarer. */
function Drop({ id, onClose }: { id: string; onClose(): void }) {
  const { openDrop } = useWallet();
  const avatar = useAvatar();
  const [found, setFound] = useState<Found | null>(null);
  const [steps, setSteps] = useState<readonly DropRarity[]>([]);
  const [taps, setTaps] = useState(0);
  const open = found !== null && taps > steps.length;
  const now: DropRarity = taps === 0 ? 'common' : steps[Math.min(taps, steps.length) - 1]!;
  const rank = DROP_ORDER.indexOf(now);
  const tap = async () => {
    if (open) return;
    let all = steps;
    if (!found) {
      // Written down at the first tap: closing the app after it loses nothing.
      const f = await openDrop(id);
      if (!f) return onClose();
      setFound(f);
      setSteps((all = dropSteps(f.rarity, Math.random)));
    }
    const n = taps + 1, was = DROP_ORDER.indexOf(taps ? all[taps - 1]! : 'common');
    setTaps(n);
    if (n > all.length) {
      sfx.pop();
      sfx.reveal(found!.rarity);
      return buzz([30, 40, 80]);
    }
    if (DROP_ORDER.indexOf(all[n - 1]!) > was) sfx.riser(300), buzz([20, 30, 40]);
    else sfx.tick(), buzz(12);
  };
  const w = found?.wear[0];
  return createPortal(
    <div className={`reveal drop is-at-${open ? 'open' : taps ? 'crack' : 'closed'} is-${now}`} role="dialog" aria-modal="true" aria-label="טיפת חריפות" onClick={() => void tap()}>
      <div className="reveal__glow" aria-hidden="true" />
      <div className="reveal__rays" aria-hidden="true" />
      {open && Array.from({ length: 12 + rank * 12 }, (_, i) => <i key={i} className="reveal__bit" aria-hidden="true" style={{ '--a': `${(i * 137.5) % 360}deg`, '--far': `${110 + ((i * 53) % 150)}px`, '--late': `${(i % 6) * 40}ms` } as React.CSSProperties} />)}
      <div className="reveal__card">
        <p className="reveal__top">{open ? 'קיבלת!' : 'טיפת חריפות'}</p>
        {open ? (
          <>
            {w ? (
              <svg className="reveal__wear" viewBox="-42 -86 84 92" width={170} height={170} aria-hidden="true">
                <AvatarArt a={{ ...avatar, [w.slot]: w.id }} cheer />
              </svg>
            ) : (
              <Chili size={130} />
            )}
            <p className="reveal__rarity">{RARITY_LABEL[found.rarity]}</p>
            {w && <h2>{w.name}</h2>}
            <p className="drop__got">
              <Coins n={found.coins} sign="+" size={24} />
              {found.tickets ? <span>+{found.tickets} 🎟️</span> : null}
            </p>
            <button className="k-btn k-btn--primary" onClick={(e) => (e.stopPropagation(), onClose())}>
              יופי!
            </button>
          </>
        ) : (
          <>
            <button key={taps} className="drop__art" aria-label={`לנגוע בטיפה, ${taps} מתוך 3`}>
              <Chili size={190} />
            </button>
            <p className="reveal__line">
              {taps === 0 ? 'נוגעים, והיא עשויה להפוך לנדירה יותר' : taps < 3 ? `${RARITY_LABEL[now]}… עוד ${3 - taps}` : `${RARITY_LABEL[now]}! נגיעה אחרונה`}
            </p>
            <p className="drop__odds" aria-label="הסיכויים">
              {DROP_ORDER.map((r) => (
                <span key={r} className={`is-${r}`}>
                  {RARITY_LABEL[r]} {DROP_ODDS[r]}%
                </span>
              ))}
            </p>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
/** Used by the guide too: what each kind holds. */
export const dropLine = () => DROP_ORDER.map((r) => `${RARITY_LABEL[r]}: ${DROP_PRIZE[r].coins} 🪙${DROP_PRIZE[r].tickets ? ` ו־${DROP_PRIZE[r].tickets} 🎟️` : ''}${DROP_PRIZE[r].wear ? ' ופריט לדמות' : ''}`).join(', ');

/** The little chili, in the colour of what it is now. */
const Chili = ({ size }: { size: number }) => (
  <svg className="chili" viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
    <path d="M9 1h3v1h1v1h-2v1h1v1h1v5h-1v2h-1v1h-1v1H8v1H4v-1H3v-2h2v-1h1V9h1V5h1V4h2V2H9z" fill="#150d3a" />
    <path d="M10 2h2v1h-1v1h-1z" fill="#4fb04a" />
    <path d="M8 5h4v5h-1v2h-1v1H8v1H4v-1h2v-1h1v-2h1z" fill="var(--chili, var(--r))" />
    <path d="M9 6h1v3H9zM8 10h1v1H8z" fill="#fff" opacity=".75" />
  </svg>
);
