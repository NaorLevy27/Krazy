import { RARITIES, RARITY_NAME } from '@krazy/economy';
import { krazyBoxUrl } from '@krazy/ui';
import { saveAvatar, useAvatar } from '../app/avatar';
import { AvatarArt } from '../world/AvatarArt';
import { BOX_COLOR, CAPSULE_COLOR } from './colors';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import type { Catch } from '../app/wallet';
import { Coins } from '../components/Coin';
import { putUp } from '../app/room';
import { GoodPic } from './GoodPic';

/** How long the light builds in the crack before the lid goes: a rare one is worth waiting for. */
const BUILD = { common: 700, rare: 1_000, epic: 1_500, legendary: 3_200 } as const;
type Stage = 'closed' | 'crack' | 'open';

/**
 * A box opens. Closed, it tells nothing. A tap, and light comes through the crack; the lid flies
 * off, the whole screen glows in the colour of the rarity, and there it stands.
 */
export function Reveal({ c, onClose }: { c: Catch; onClose(): void }) {
  const avatar = useAvatar(), navigate = useNavigate();
  const { rarity, wear, piece, coins } = c.loot!, ball = c.from === 'ball', rank = RARITIES.indexOf(rarity);
  const [stage, setStage] = useState<Stage>('closed');
  const color = ball ? CAPSULE_COLOR[rarity]! : c.from === 'gold' ? '#ffc928' : BOX_COLOR;
  const name = wear?.name ?? piece?.name ?? `${coins.toLocaleString('he-IL')} מטבעות`;
  const timers = useRef<number[]>([]);
  const later = (f: () => void, ms: number) => timers.current.push(window.setTimeout(f, ms));
  const open = () => {
    timers.current.forEach(window.clearTimeout);
    setStage('open');
    sfx.pop();
    sfx.reveal(rarity);
    buzz(rank > 1 ? [30, 40, 30, 40, 90] : [20, 30, 40]);
  };
  const crack = () => {
    timers.current.forEach(window.clearTimeout);
    setStage('crack');
    sfx.riser(BUILD[rarity]);
    buzz([10, 60, 10, 60, 14]);
    later(open, BUILD[rarity]);
  };
  useEffect(() => {
    sfx.bump();
    // Nobody has to know to tap.
    later(crack, 2_600);
    const all = timers.current;
    return () => all.forEach(window.clearTimeout);
    // Once for each box.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const shown = stage === 'open';
  return createPortal(
    <div
      className={`reveal is-at-${stage} is-${stage === 'closed' ? 'none' : rarity}`}
      role="dialog"
      aria-modal="true"
      aria-label={shown ? `${name}, ${RARITY_NAME[rarity]}` : ball ? 'קפסולה סגורה' : 'קופסה סגורה'}
      style={{ '--build': `${BUILD[rarity]}ms` } as React.CSSProperties}
      onClick={stage === 'closed' ? crack : stage === 'crack' ? open : undefined}
    >
      <div className="reveal__glow" aria-hidden="true" />
      <div className="reveal__rays" aria-hidden="true" />
      {shown && <div className="reveal__flash" aria-hidden="true" />}
      {shown &&
        Array.from({ length: 10 + rank * 12 }, (_, i) => (
          <i key={i} className="reveal__bit" aria-hidden="true" style={{ '--a': `${(i * 137.5) % 360}deg`, '--far': `${110 + ((i * 53) % 150)}px`, '--late': `${(i % 6) * 40}ms` } as React.CSSProperties} />
        ))}
      <div className="reveal__card">
        <p className="reveal__top">{!shown ? (stage === 'closed' ? (ball ? 'מה בקפסולה?' : 'מה בפנים?') : '\u00a0') : piece ? 'משהו לארקייד שלך!' : wear ? 'פריט חדש לדמות!' : 'מטבעות!'}</p>
        {shown ? (
          <div className="reveal__doll">
            {piece ? (
              <GoodPic g={piece} size={150} />
            ) : wear ? (
              <svg className="reveal__wear" viewBox="-42 -86 84 92" width={196} height={196} aria-hidden="true">
                <AvatarArt a={{ ...avatar, [wear.slot]: wear.id }} cheer />
              </svg>
            ) : (
              <span className="reveal__coins">
                <Coins n={coins} size={46} />
              </span>
            )}
          </div>
        ) : null}
          <button className={`reveal__box ${ball ? 'is-ball' : ''}`} style={{ '--ball': color } as React.CSSProperties} onClick={(e) => (e.stopPropagation(), stage === 'closed' ? crack() : stage === 'crack' && open())} aria-label="לפתוח את הקופסה" tabIndex={shown ? -1 : 0} aria-hidden={shown}>
            {ball ? (
              <>
                <span className="ball__base" />
                <span className="ball__top" />
              </>
            ) : (
              <>
            <img className="reveal__base kzk" src={krazyBoxUrl(color, stage === 'closed' ? 'closed' : 'open')} width={196} height={196} alt="" />
            {stage !== 'closed' && <img className="reveal__lid kzk" src={krazyBoxUrl(color, 'lid')} width={196} height={196} alt="" />}
              </>
            )}
            {stage === 'crack' && <span className="reveal__crack" aria-hidden="true" />}
          </button>
        {stage === 'closed' && <p className="reveal__line">נגיעה לפתיחה</p>}
        {shown && (
          <>
            <h2>{name}</h2>
            {rarity !== 'common' && <p className="reveal__rarity">{RARITY_NAME[rarity]}</p>}
            {!wear && !piece && rarity !== 'common' && <p className="reveal__line">הכול בנדירות הזו כבר אצלך, אז יצאו מטבעות</p>}
            {(piece || wear) && (
              <button className="k-btn k-btn--primary" autoFocus onClick={() => (wear ? saveAvatar({ ...avatar, [wear.slot]: wear.id }) : putUp(piece!), onClose(), piece && navigate('/arcade/mine'))}>
                {wear ? 'ללבוש עכשיו' : 'להציב ולראות'}
              </button>
            )}
            <button className={piece || wear ? 'reveal__more' : 'k-btn k-btn--primary'} onClick={onClose} autoFocus={!piece && !wear}>
              {wear ? 'לשמור בארון' : piece ? 'לאחר כך' : 'יופי!'}
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
