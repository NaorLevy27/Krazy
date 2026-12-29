import { packPool, PACKS, RARITIES, RARITY_NAME, wearId, type Avatar, type Pack, type WearItem } from '@krazy/economy';
import { PrimaryButton, SecondaryButton } from '@krazy/ui';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { saveAvatar } from '../app/avatar';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { AvatarArt } from '../world/AvatarArt';
import { Coins } from './Coin';
import { Confetti } from './Confetti';
import { Sheet } from './Sheet';

/** Packs for the character: the odds in sight, one tap to open, and the finds turned over one by one. */
export function Packs({ avatar, owned }: { avatar: Avatar; owned: ReadonlySet<string> }) {
  const wallet = useWallet();
  const [open, setOpen] = useState<Pack | null>(null);
  const [found, setFound] = useState<readonly WearItem[] | null>(null);
  const [turned, setTurned] = useState(0);
  const [busy, setBusy] = useState(false);
  const left = packPool(owned).length;

  const buy = async (p: Pack) => {
    if (busy) return;
    setBusy(true);
    const got = await wallet.openPack(p.id);
    setBusy(false);
    if (!got) return;
    setTurned(0);
    setFound(got);
  };
  const turn = () => {
    const next = found![turned]!;
    setTurned(turned + 1);
    if (next.rarity === 'legendary' || next.rarity === 'epic') sfx.win();
    else sfx.coin();
  };
  const close = () => {
    setOpen(null);
    setFound(null);
  };
  const wearAll = () => {
    saveAvatar({ ...avatar, ...Object.fromEntries(found!.map((w) => [w.slot, w.id])) });
    close();
  };
  const last = found && turned > 0 ? found[turned - 1]! : null;

  if (!left) return <p className="packs__done">האוסף שלם. כל הפריטים שלך! 👑</p>;
  return (
    <div className="packs">
      {PACKS.map((p) => (
        <button key={p.id} className={`pack is-${p.id}`} onClick={() => setOpen(p)}>
          <PackArt id={p.id} />
          <span>
            <b>{p.name}</b>
            <small>
              {Math.min(p.count, left)} פריטים{p.sure !== 'common' && ` · לפחות אחד ${RARITY_NAME[p.sure]}`}
            </small>
            <span className="pack__odds" aria-label="הסיכויים לכל פריט">
              {RARITIES.map((r) => (
                <span key={r}>
                  {RARITY_NAME[r]} {p.odds[r]}%
                </span>
              ))}
            </span>
          </span>
          <em className={wallet.coins >= p.price ? 'is-ok' : ''}>
            <Coins n={p.price} />
          </em>
        </button>
      ))}
      <p className="packs__note">עוד {left} פריטים מחכים. אף פעם לא מקבלים משהו שכבר יש, והמטבעות באים רק ממשחקים.</p>

      {createPortal(
      <Sheet open={open !== null} onClose={found && turned < found.length ? undefined : close} label="חבילה">
        {open && !found && (
          <div className="packs__open">
            <PackArt id={open.id} big />
            <h2>{open.name}</h2>
            <dl className="packs__odds" aria-label="הסיכויים לכל פריט">
              {RARITIES.map((r) => (
                <div key={r} className={`is-${r}`}>
                  <dt>{RARITY_NAME[r]}</dt>
                  <dd>{open.odds[r]}%</dd>
                </div>
              ))}
            </dl>
            <p>{open.sure === 'common' ? `${open.count} פריטים, כל אחד לפי הסיכויים האלה.` : `${open.count} פריטים. ${open.count - 1} לפי הסיכויים האלה, ואחד בטוח ${RARITY_NAME[open.sure]} ומעלה.`}</p>
            <PrimaryButton block disabled={busy || wallet.coins < open.price} onClick={() => void buy(open)}>
              {wallet.coins < open.price ? <>חסרים <Coins n={open.price - wallet.coins} /></> : <>לפתוח ב־<Coins n={open.price} /></>}
            </PrimaryButton>
          </div>
        )}
        {found && turned < found.length && (
          <button className="packs__turn" onClick={turn} aria-label={`לגלות פריט ${turned + 1} מתוך ${found.length}`}>
            {last ? <Found w={last} avatar={avatar} /> : <PackArt id={open!.id} big shake />}
            <span>{turned ? `נגיעה לפריט הבא · ${turned}/${found.length}` : 'נגיעה לפתיחה'}</span>
          </button>
        )}
        {found && turned >= found.length && (
          <div className="packs__open">
            {last && <Found w={last} avatar={avatar} />}
            <div className="packs__row">
              {found.map((w) => (
                <span key={w.id} className={`is-${w.rarity}`}>
                  <Shown w={w} avatar={avatar} />
                  <small>{w.name}</small>
                </span>
              ))}
            </div>
            <PrimaryButton block onClick={wearAll}>
              ללבוש הכול
            </PrimaryButton>
            <SecondaryButton block onClick={close}>
              לשמור בארון
            </SecondaryButton>
          </div>
        )}
      </Sheet>,
      document.body,
      )}
      {last && (last.rarity === 'legendary' || last.rarity === 'epic') && <Confetti key={last.id} />}
    </div>
  );
}

const Shown = ({ w, avatar }: { w: WearItem; avatar: Avatar }) => (
  <svg viewBox="-42 -82 84 88" aria-hidden="true">
    <AvatarArt a={{ ...avatar, hat: null, glasses: null, extra: null, pet: null, aura: null, [w.slot]: w.id }} mayor={false} cheer={w.rarity === 'legendary'} />
  </svg>
);

function Found({ w, avatar }: { w: WearItem; avatar: Avatar }) {
  return (
    <div key={w.id} className={`packs__found is-${w.rarity}`} role="status">
      <Shown w={w} avatar={avatar} />
      <small>{RARITY_NAME[w.rarity]}</small>
      <b>{w.name}</b>
    </div>
  );
}

const TINT: Record<string, readonly [string, string, string]> = { small: ['#7b3cff', '#4b2e9e', '#2fd9ff'], silver: ['#c9d3e4', '#8894ab', '#e8319f'], gold: ['#ffc928', '#d08a12', '#e8319f'] };

/** A wrapped box with a bow, in whole pixels. */
function PackArt({ id, big, shake }: { id: string; big?: boolean; shake?: boolean }) {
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
