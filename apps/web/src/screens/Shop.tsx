import { CHAPTERS, isChapterOpen, itemsIn } from '@krazy/economy';
import { CurrencyIndicator, IconBack, IconCheck, IconLock, IconStar, IsoThumb } from '@krazy/ui';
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
        <CurrencyIndicator amount={wallet.stars} />
      </header>
      <p className="shop__sub">כל מה שקונים מוצב מיד בעיר, ואפשר להזיז אחר כך</p>

      {CHAPTERS.map((chapter) => {
        const open = isChapterOpen(chapter, wallet.owned);
        return (
          <section key={chapter.id} className="shop-ch">
            <h2 className="shop-ch__name">
              {chapter.name}
              {!open && <IconLock size={15} className="shop-ch__lock" />}
            </h2>
            <div className="shop-grid">
              {itemsIn(chapter.id).map((item) => {
                const owned = wallet.owned.has(item.id) && !item.repeatable;
                const count = wallet.purchases.filter((p) => p.itemId === item.id).length;
                const affordable = wallet.stars >= item.price;
                return (
                  <button
                    key={item.id}
                    className={`shop-item ${owned ? 'is-owned' : ''} ${!open ? 'is-locked' : ''}`}
                    onClick={() => setSelected(item.id)}
                  >
                    <span className="shop-item__art">
                      <IsoThumb id={item.id} size={84} />
                    </span>
                    <span className="shop-item__name">{item.name}</span>
                    {item.repeatable && count > 0 && <span className="shop-item__count">יש לך {count}</span>}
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

      <BuildSheet itemId={selected} onClose={() => setSelected(null)} onBuilt={(id) => navigate(`/world?fresh=${id}`)} />
    </div>
  );
}
