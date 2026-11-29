import { CHAPTERS, isChapterEarned, isChapterOpen, itemsIn, landPrice } from '@krazy/economy';
import { WalletStars } from '../components/WalletStars';
import { IconBack, IconCheck, IconLock, IconStar, IsoThumb } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { BuildSheet } from '../components/BuildSheet';

export function Shop() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="page shop">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate('/world')} aria-label="חזרה לעולם">
          <IconBack />
        </button>
        <h1 className="shop__title">חנות</h1>
        <WalletStars />
      </header>
      <p className="shop__sub">כל מה שקונים מוצב מיד בעיר, ואפשר להזיז אחר כך</p>

      {CHAPTERS.filter((chapter) => isChapterOpen(chapter, wallet.owned)).map((chapter) => {
        const open = true;
        return (
          <section key={chapter.id} className="shop-ch">
            <h2 className="shop-ch__name">
              {chapter.name}
              {!open && <IconLock size={15} className="shop-ch__lock" />}
            </h2>
            <div className="shop-grid">
              {itemsIn(chapter.id).map((item) => {
                const owned = wallet.owned.has(item.id) && item.landmark;
                const count = wallet.purchases.filter((p) => p.itemId === item.id).length;
                const affordable = wallet.stars >= item.price;
                return (
                  <button
                    key={item.id}
                    className={`shop-item ${owned ? 'is-owned' : ''} ${!open ? 'is-locked' : ''}`}
                    onClick={() => (item.flat ? navigate(`/world?paint=${item.id}`) : setSelected(item.id))}
                  >
                    <span className="shop-item__art">
                      <IsoThumb id={item.id} size={84} />
                    </span>
                    <span className="shop-item__name">{item.name}</span>
                    {!item.landmark && count > 0 && <span className="shop-item__count">יש לך {count}</span>}
                    {owned ? (
                      <span className="shop-item__tag is-owned">
                        <IconCheck size={14} />
                        נבנה
                      </span>
                    ) : !open ? (
                      <span className="shop-item__tag">
                        <IconLock size={13} />
                        נעול
                      </span>
                    ) : (
                      <span className={`shop-item__tag is-price ${affordable ? 'is-affordable' : ''}`}>
                        <IconStar size={13} />
                        {item.price}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      {(() => {
        // Only the stages she has reached; the next one is a promise, not a shop window.
        const next = CHAPTERS.find((c) => !isChapterOpen(c, wallet.owned));
        if (!next) return null;
        const after = CHAPTERS.find((c) => c.id === next.unlockAfter?.chapter);
        const need = next.unlockAfter
          ? Math.max(0, next.unlockAfter.built - itemsIn(next.unlockAfter.chapter).filter((i) => !i.flat && wallet.owned.has(i.id)).length)
          : 0;
        return (
          <section
            className={`shop-next ${isChapterEarned(next, wallet.owned) ? 'is-ready' : ''}`}
            aria-label="השלב הבא"
            onClick={() => isChapterEarned(next, wallet.owned) && navigate('/world')}
          >
            <IconLock size={18} />
            <div>
              <b>השלב הבא: {next.name}</b>
              <p>
                {isChapterEarned(next, wallet.owned) && wallet.nextLand !== null
                  ? `אפשר לפתוח אותו בעולם ב־${landPrice(wallet.nextLand)} ★`
                  : next.unlockAfter
                  ? `נפתח אחרי שבונים עוד ${need} ${need === 1 ? 'בניין שונה' : 'בניינים שונים'} ב${(after?.name ?? '').replace(/^ה/, '')}`
                  : 'נפתח כשכל הבניינים בעיר עומדים'}
              </p>
            </div>
          </section>
        );
      })()}

      <BuildSheet itemId={selected} onClose={() => setSelected(null)} onBuilt={(id) => navigate(`/world?fresh=${id}`)} />
    </div>
  );
}
