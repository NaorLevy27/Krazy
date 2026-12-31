import { goodRarity, RARITY_NAME, hasKrazyk, krazykAt, POWDER, RARITY_LABEL, RARITY_ORDER, rarityOf } from '@krazy/economy';
import { krazyBoxUrl } from '@krazy/ui';
import { saveAvatar, useAvatar } from '../app/avatar';
import { AvatarArt } from '../world/AvatarArt';
import { BOX_COLOR, CAPSULE_COLOR } from './colors';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { useWallet, type Catch } from '../app/wallet';
import { shareKrazyk } from './shareCard';
import { GoodPic } from './GoodPic';
import { KrazykPic } from './KrazykPic';

/** How long the light builds in the crack before the lid goes: a rare one is worth waiting for. */
const BUILD = { common: 700, rare: 1_000, epic: 1_500, wonderful: 2_200, legendary: 3_200 } as const;
type Stage = 'closed' | 'crack' | 'open';

/**
 * A box opens. Closed, it tells nothing. A tap, and light comes through the crack; the lid flies
 * off, the whole screen glows in the colour of the rarity, and there it stands.
 */
export function Reveal({ c, onClose, action }: { c: Catch; onClose(): void; action?: { label: ReactNode; go(): void } }) {
  const { melt, shelf } = useWallet();
  const [melted, setMelted] = useState(false);
  const avatar = useAvatar();
  const wear = c.wear ?? null, piece = c.piece ?? null, capsule = c.wear !== undefined, navigate = useNavigate();
  const rarity = capsule ? (wear?.rarity ?? (piece ? goodRarity(piece) : 'common')) : rarityOf(c.doll), rank = RARITY_ORDER.indexOf(rarity);
  const [stage, setStage] = useState<Stage>('closed');
  const doll = krazykAt(c.machine, c.doll);
  const color = capsule ? CAPSULE_COLOR[rarity]! : rarity === 'legendary' ? '#ffc928' : BOX_COLOR;
  const timers = useRef<number[]>([]);
  const later = (f: () => void, ms: number) => timers.current.push(window.setTimeout(f, ms));
  const open = () => {
    timers.current.forEach(window.clearTimeout);
    setStage('open');
    sfx.pop();
    sfx.reveal(rarity);
    buzz(rank > 2 ? [30, 40, 30, 40, 90] : [20, 30, 40]);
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
      aria-label={shown ? `${wear?.name ?? piece?.name ?? doll.name}, ${RARITY_LABEL[rarity]}` : capsule ? 'קפסולה סגורה' : 'קופסה סגורה'}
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
        <p className="reveal__top">{!shown ? (stage === 'closed' ? (capsule ? 'מה בקפסולה?' : 'מי בפנים?') : '\u00a0') : capsule ? (piece ? 'משהו לארקייד שלך!' : wear ? 'פריט חדש לדמות!' : 'כל הארון שלך!') : c.fresh ? 'קרייזיק חדש!' : 'כפילות'}</p>
        {shown ? (
          <div className={`reveal__doll ${melted ? 'is-melted' : ''}`}>
            {piece ? (
              <GoodPic g={piece} size={150} />
            ) : capsule ? (
              <svg className="reveal__wear" viewBox="-42 -86 84 92" width={196} height={196} aria-hidden="true">
                <AvatarArt a={wear ? { ...avatar, [wear.slot]: wear.id } : avatar} cheer />
              </svg>
            ) : (
              <KrazykPic machine={c.machine} i={c.doll} face="happy" size={196} />
            )}
          </div>
        ) : null}
          <button className={`reveal__box ${capsule ? 'is-ball' : ''}`} style={{ '--ball': color } as React.CSSProperties} onClick={(e) => (e.stopPropagation(), stage === 'closed' ? crack() : stage === 'crack' && open())} aria-label="לפתוח את הקופסה" tabIndex={shown ? -1 : 0} aria-hidden={shown}>
            {capsule ? (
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
            <h2>{capsule ? (wear?.name ?? piece?.name ?? 'אין מה להוסיף') : doll.name}</h2>
            <p className="reveal__rarity">{capsule ? (piece ? RARITY_NAME[goodRarity(piece)] : wear ? RARITY_NAME[wear.rarity] : 'כל הפריטים אצלך') : RARITY_LABEL[rarity]}</p>
            {!capsule && <p className="reveal__line">{doll.line}</p>}
            {piece && (
              <button className="reveal__powder" onClick={() => (onClose(), navigate('/arcade/mine'))}>
                לארקייד שלי, לסדר
              </button>
            )}
            {wear && (
              <button className="reveal__powder" onClick={() => (saveAvatar({ ...avatar, [wear.slot]: wear.id }), onClose())}>
                ללבוש עכשיו
              </button>
            )}
            {!c.fresh && hasKrazyk(shelf, c.machine, c.doll) && c.doll < 7 && (
              <button className="reveal__powder" disabled={melted} onClick={() => void melt(c.machine, c.doll).then((ok) => ok && (setMelted(true), sfx.melt(), buzz([8, 20, 8, 20, 8])))}>
                {melted ? `✨ +${POWDER[rarity]} אבקת צ׳ילי` : `להמיס ל־${POWDER[rarity]} ✨, או לשמור כמתנה לחבר`}
              </button>
            )}
            <button className="k-btn k-btn--primary" onClick={onClose} autoFocus>
              {piece ? 'יופי!' : capsule ? 'לארון!' : 'לגן!'}
            </button>
            {!capsule && c.fresh && rank > 1 && (
              <button className="reveal__powder" onClick={() => void shareKrazyk(c.machine, c.doll)}>
                📸 להראות לחברים
              </button>
            )}
            {action && (
              <button className="reveal__more" onClick={action.go}>
                {action.label}
              </button>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
