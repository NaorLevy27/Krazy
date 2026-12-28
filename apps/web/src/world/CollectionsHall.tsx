import { collectionStatus, COLLECTION_GIFT, FURNITURE, itemById, WEAR } from '@krazy/economy';
import { IsoThumb } from '@krazy/ui';
import { useMemo } from 'react';
import { useWallet } from '../app/wallet';
import { giftCity } from '../online/city';

const RARITY = { common: 'רגיל', rare: 'נדיר', legendary: 'אגדי' } as const;

/** Every collection: which pieces she has, and the reward for finishing it. */
export function CollectionsHall() {
  const wallet = useWallet();
  const list = useMemo(() => collectionStatus(wallet.owned, wallet.bonusIds), [wallet.owned, wallet.bonusIds]);
  return (
    <div className="cols">
      {list.map(({ collection: c, have, done, claimed }) => (
        <section key={c.id} className={`cols__set ${done ? 'is-done' : ''}`}>
          <header>
            <b>
              {c.icon} {c.name}
            </b>
            <small>
              {have.size}/{c.pieces.length} · מתנה: {COLLECTION_GIFT.wood} עץ, {COLLECTION_GIFT.stone} אבן
            </small>
          </header>
          <div className="cols__pieces">
            {c.pieces.map((p) => {
              const city = itemById(p.id);
              const label = p.id.startsWith('furn:') ? FURNITURE.find((f) => `furn:${f.id}` === p.id)?.name : p.id.startsWith('wear:') ? WEAR.find((w) => `wear:${w.id}` === p.id)?.name : p.name;
              return (
                <span key={p.id} className={`cols__piece is-${p.rarity} ${have.has(p.id) ? 'is-have' : ''}`} title={RARITY[p.rarity]}>
                  {city ? <IsoThumb id={p.id} size={40} /> : <span className="cols__glyph">{p.id.startsWith('furn:') ? '🛋️' : '🎩'}</span>}
                  <small>{label}</small>
                </span>
              );
            })}
          </div>
          {done &&
            (claimed ? (
              <p className="cols__claimed">האוסף שלם ✓</p>
            ) : (
              <button className="bcard__visit" onClick={() => void giftCity('collection', c.id).then((g) => g && wallet.claim(`col:${c.id}`, 0, 'collection'))}>
                לקבל את המתנה
              </button>
            ))}
        </section>
      ))}
    </div>
  );
}
