import { RARITIES, RARITY_NAME, type Avatar, type Found, type Pack } from '@krazy/economy';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { saveAvatar } from '../app/avatar';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { AvatarArt } from '../world/AvatarArt';
import { IconCoin } from './Coin';

/** How long the light builds before a piece is shown, by how rare it is. */
const WAIT = { common: 420, rare: 650, epic: 950, legendary: 1_500 } as const;
type Stage = 'coin' | 'shake' | 'shape' | 'shown' | 'all';

/**
 * A pack opens: the coin goes in, the box shakes in the colour of the best thing inside, and then
 * piece after piece, first its shape and then itself. A tap goes on, and "לדלג" goes to the end.
 */
export function Opening({ pack, found, avatar, onClose }: { pack: Pack; found: readonly Found[]; avatar: Avatar; onClose(): void }) {
  const [stage, setStage] = useState<Stage>('coin');
  const [at, setAt] = useState(0);
  const timer = useRef(0);
  const best = found.at(-1)!.w.rarity;
  const f = found[at]!;
  const after = (ms: number, then: () => void) => (window.clearTimeout(timer.current), (timer.current = window.setTimeout(then, ms)));
  const shape = (i: number) => {
    setAt(i);
    setStage('shape');
    const r = found[i]!.w.rarity;
    if (r !== 'common') sfx.riser(WAIT[r]);
    after(WAIT[r], () => show(i));
  };
  const show = (i: number) => {
    window.clearTimeout(timer.current);
    const { w, tickets } = found[i]!;
    setStage('shown');
    sfx.pop();
    sfx.reveal(w.rarity);
    buzz(w.rarity === 'legendary' ? [40, 40, 40, 40, 120] : w.rarity === 'epic' ? [30, 30, 60] : 16);
    if (tickets) after(700, () => sfx.melt());
  };
  useEffect(() => {
    sfx.coinIn();
    after(750, () => {
      setStage('shake');
      sfx.riser(1_300);
      buzz([15, 60, 15, 60, 15]);
      after(1_300, () => shape(0));
    });
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const end = () => (window.clearTimeout(timer.current), setStage('all'));
  const tap = () => {
    if (stage === 'coin' || stage === 'shake') return shape(0);
    if (stage === 'shape') return show(at);
    if (stage === 'shown') return at + 1 < found.length ? shape(at + 1) : end();
  };
  const fresh = found.filter((x) => !x.tickets), tickets = found.reduce((n, x) => n + x.tickets, 0);
  const wearAll = () => {
    saveAvatar({ ...avatar, ...Object.fromEntries(fresh.map((x) => [x.w.slot, x.w.id])) });
    onClose();
  };
  const tone = stage === 'coin' ? 'none' : stage === 'shake' ? best : stage === 'all' ? best : f.w.rarity;
  const rank = RARITIES.indexOf(f.w.rarity);
  return createPortal(
    <div className={`reveal pko is-${stage} is-${tone} ${stage === 'shown' || stage === 'all' ? 'is-at-open' : stage === 'coin' ? 'is-at-closed' : 'is-at-crack'}`} role="dialog" aria-modal="true" aria-label={pack.name} onClick={stage === 'all' ? undefined : tap}>
      <div className="reveal__glow" aria-hidden="true" />
      <div className="reveal__rays" aria-hidden="true" />
      {stage === 'shown' && <div key={`f${at}`} className="reveal__flash" aria-hidden="true" />}
      {stage === 'shown' && Array.from({ length: 8 + rank * 14 }, (_, i) => <i key={`${at}:${i}`} className="reveal__bit" aria-hidden="true" style={{ '--a': `${(i * 137.5) % 360}deg`, '--far': `${110 + ((i * 53) % 150)}px`, '--late': `${(i % 6) * 40}ms` } as React.CSSProperties} />)}
      {stage === 'all' ? (
        <div className="reveal__card pko__all">
          <p className="reveal__top">{fresh.length ? 'בארון שלך!' : 'הכול כפול'}</p>
          <div className="trail__got">
            {found.map((x) => (
              <span key={x.w.id} className={`is-${x.w.rarity} ${x.tickets ? 'is-dust' : ''}`}>
                <Shown f={x} avatar={avatar} />
                <b>{x.w.name}</b>
                <small>{x.tickets ? `+${x.tickets} 🎟️` : RARITY_NAME[x.w.rarity]}</small>
              </span>
            ))}
          </div>
          {tickets > 0 && <p className="reveal__line">כפילות הופכת לכרטיסים, ובדלפק הפרסים בוחרים איתם פריט שחסר.</p>}
          {fresh.length > 0 && (
            <button className="k-btn k-btn--primary" onClick={wearAll}>
              ללבוש הכול
            </button>
          )}
          <button className={fresh.length ? 'reveal__more' : 'k-btn k-btn--primary'} onClick={onClose}>
            {fresh.length ? 'לשמור בארון' : 'הבנתי'}
          </button>
        </div>
      ) : (
        <div className="reveal__card">
          {stage === 'coin' || stage === 'shake' ? (
            <div className="pko__box">
              <PackArt id={pack.id} big shake={stage === 'shake'} />
              {stage === 'coin' && (
                <span className="pko__coin">
                  <IconCoin size={46} />
                </span>
              )}
            </div>
          ) : (
            <div key={at} className={`pko__piece ${stage === 'shape' ? 'is-shape' : ''} ${f.tickets ? 'is-double' : ''}`}>
              <Shown f={f} avatar={avatar} />
            </div>
          )}
          <p className="reveal__rarity" style={{ visibility: stage === 'shown' ? undefined : 'hidden' }}>
            {RARITY_NAME[f.w.rarity]}
          </p>
          <h2 style={{ visibility: stage === 'shown' ? undefined : 'hidden' }}>{f.w.name}</h2>
          <p className="reveal__line">{stage === 'shown' ? (f.tickets ? `כבר יש לך. במקומו ${f.tickets} 🎟️` : at + 1 < found.length ? `נגיעה לבא · ${at + 1}/${found.length}` : 'נגיעה לסיום') : '\u00a0'}</p>
          <button className="reveal__more" onClick={(e) => (e.stopPropagation(), end())}>
            לדלג
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}

const Shown = ({ f: { w }, avatar }: { f: Found; avatar: Avatar }) => (
  <svg viewBox="-42 -86 84 92" aria-hidden="true">
    <AvatarArt a={{ ...avatar, hat: null, glasses: null, extra: null, pet: null, aura: null, [w.slot]: w.id }} mayor={false} cheer={w.rarity === 'legendary'} />
  </svg>
);

const TINT: Record<string, readonly [string, string, string]> = { theme: ['#e8319f', '#9a1f6c', '#35e08a'], small: ['#7b3cff', '#4b2e9e', '#2fd9ff'], silver: ['#c9d3e4', '#8894ab', '#e8319f'], gold: ['#ffc928', '#d08a12', '#e8319f'] };

/** A wrapped box with a bow, in whole pixels. */
export function PackArt({ id, big, shake }: { id: string; big?: boolean; shake?: boolean }) {
  const [c, d, r] = TINT[id]!;
  return (
    <svg className={`pack__art ${big ? 'is-big' : ''} ${shake ? 'is-shake' : ''}`} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M1 6h14v3H1zM2 9h12v6H2z" fill="#1a1046" />
      <path d="M2 7h12v1H2zM3 9h10v5H3z" fill={c} />
      <path d="M11 9h2v5h-2zM12 7h2v1h-2z" fill={d} />
      <path d="M7 7h2v7H7z" fill={r} />
      <path d="M4 2h3v1h2V2h3v3h-2v1H6V5H4z" fill="#1a1046" />
      <path d="M5 3h2v2H5zM9 3h2v2H9zM7 4h2v2H7z" fill={r} />
    </svg>
  );
}
