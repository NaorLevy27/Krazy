import { CHAPTERS, itemById } from '@krazy/economy';
import { IconLock, IconStar, IsoThumb, PrimaryButton, SecondaryButton } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { Sheet } from './Sheet';

interface Props {
  itemId: string | null;
  onClose(): void;
  /** Called with the new placement id (or the item id if it went to storage). */
  onBuilt(id: string): void;
}

export function BuildSheet({ itemId, onClose, onBuilt }: Props) {
  const wallet = useWallet();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const item = itemId ? itemById(itemId) : undefined;
  const verdict = itemId ? wallet.check(itemId) : null;
  const chapter = item ? CHAPTERS.find((c) => c.id === item.chapter) : undefined;

  const build = async () => {
    if (!itemId || busy) return;
    setBusy(true);
    const result = await wallet.buy(itemId);
    setBusy(false);
    if (result.ok) onBuilt(result.placementId ?? itemId);
  };

  return (
    <Sheet open={Boolean(item)} onClose={onClose} label="בנייה">
      {item && verdict && (
        <div className="build">
          <div className="build__art">
            <IsoThumb id={item.id} size={132} />
          </div>
          <p className="build__chapter">{chapter?.name}</p>
          <h2 className="build__name">{item.name}</h2>
          <p className="build__blurb">{item.blurb}</p>
          <p className="build__repeat">{item.landmark ? 'אתר דגל: יש רק אחד בעיר' : 'אפשר לבנות כמה שרוצים'}</p>

          {verdict.ok && (
            <PrimaryButton block onClick={build} disabled={busy}>
              לבנות ב-{item.price}
              <IconStar size={18} />
            </PrimaryButton>
          )}

          {!verdict.ok && verdict.reason === 'stars' && (
            <>
              <div className="build__need">
                <span>
                  יש לך {wallet.stars} <IconStar size={14} className="build__star" />
                </span>
                <span>חסרים עוד {verdict.missing}</span>
              </div>
              <PrimaryButton block onClick={() => navigate('/')}>
                לשחק ולהרוויח כוכבים
              </PrimaryButton>
            </>
          )}

          {!verdict.ok && verdict.reason === 'locked' && (
            <p className="build__locked">
              <IconLock size={16} />
              האזור הזה עוד נעול
            </p>
          )}

          {!verdict.ok && verdict.reason === 'owned' && <p className="build__locked">כבר בנוי</p>}

          <SecondaryButton block onClick={onClose} className="build__close">
            אחר כך
          </SecondaryButton>
        </div>
      )}
    </Sheet>
  );
}
