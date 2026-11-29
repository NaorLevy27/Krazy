import { byKind, CHAPTERS, isChapterEarned, isChapterOpen, itemsIn, landPrice, PRIZE_ITEMS, CIVIC_ITEMS } from '@krazy/economy';
import { KindChips, type KindFilter } from '../components/KindChips';
import { WalletStars } from '../components/WalletStars';
import { Tour } from '../components/Tour';
import { HelpButton } from '../components/HelpButton';
import { SHOP_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { IconBack, IconCheck, IconLock, IconStar, IsoThumb } from '@krazy/ui';
import { useRef, useState, type TouchEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { BuildSheet } from '../components/BuildSheet';

export function Shop() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const tour = useTour('shop');
  const [selected, setSelected] = useState<string | null>(null);
  const chapters = CHAPTERS.filter((c) => isChapterOpen(c, wallet.owned));
  // Each open stage is a shelf, and the special decorations one more at the end.
  const shelves = [...chapters.map((c) => ({ id: c.id, name: c.name, items: itemsIn(c.id) })), { id: 'civic', name: '🏛️ מבני העיר', items: [...CIVIC_ITEMS] }, { id: 'special', name: '✨ מיוחדים', items: [...PRIZE_ITEMS] }];
  // Only the stages she has reached; the next one is a promise, shown as a locked last tab.
  const next = CHAPTERS.find((c) => !isChapterOpen(c, wallet.owned));
  const pages = shelves.length + (next ? 1 : 0);
  // Opens on the newest stage: that is where the new things are.
  const [tab, setTab] = useState(() => {
    const kept = Number(sessionStorage.getItem('krazy.shop.tab'));
    return Number.isInteger(kept) && kept > 0 && kept < pages ? kept : Math.max(0, chapters.length - 1);
  });
  const [dir, setDir] = useState<'fwd' | 'back' | 'none'>('none');
  const chapter = shelves[tab];
  const [kind, setKind] = useState<KindFilter>('all');
  const groups = chapter ? byKind(chapter.items, (i) => i) : [];
  // A kind this stage doesn't have falls back to everything.
  const shown: KindFilter = kind === 'all' || groups.some((g) => g.kind === kind) ? kind : 'all';
  const visible = shown === 'all' ? groups.flatMap((g) => g.items) : groups.find((g) => g.kind === shown)!.items;
  const go = (i: number) => {
    if (i < 0 || i >= pages || i === tab) return;
    setDir(i > tab ? 'fwd' : 'back');
    setTab(i);
    sessionStorage.setItem('krazy.shop.tab', String(i));
    window.scrollTo({ top: 0 });
  };
  // A sideways swipe turns the page. Right to left: a swipe to the right goes forward.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    touch.current = t ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const from = touch.current;
    const t = e.changedTouches[0];
    touch.current = null;
    if (!from || !t) return;
    const dx = t.clientX - from.x;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(t.clientY - from.y) * 1.5) return;
    go(tab + (dx > 0 ? 1 : -1));
  };

  return (
    <div className="page shop">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate('/world')} aria-label="חזרה לעולם">
          <IconBack />
        </button>
        <h1 className="shop__title">חנות</h1>
        <span className="head-end">
          <HelpButton onClick={tour.start} />
          <WalletStars />
        </span>
      </header>
      <p className="shop__sub">כל מה שקונים מוצב מיד בעיר, ואפשר להזיז אחר כך</p>

      <nav className="shop-tabs" role="tablist" aria-label="פרקים">
        {shelves.map((c, i) => (
          <button key={c.id} role="tab" aria-selected={i === tab} className={i === tab ? 'is-on' : ''} onClick={() => go(i)}>
            {c.name}
          </button>
        ))}
        {next && (
          <button role="tab" aria-selected={tab === shelves.length} className={`is-next ${tab === shelves.length ? 'is-on' : ''}`} onClick={() => go(shelves.length)}>
            <IconLock size={13} />
            {next.name}
          </button>
        )}
      </nav>

      <div className="shop-pages" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {chapter ? (
          <section key={chapter.id} className={`shop-ch is-${dir}`} role="tabpanel" aria-label={chapter.name}>
            <KindChips kinds={groups.map((g) => ({ kind: g.kind, count: g.items.length }))} value={shown} onChange={setKind} />
            <div className="shop-grid">
              {visible.map((item) => {
                const owned = wallet.owned.has(item.id) && item.landmark;
                const count = wallet.purchases.filter((p) => p.itemId === item.id).length;
                const affordable = wallet.stars >= item.price;
                const locked = (item.minLevel ?? 0) > wallet.city.level;
                return (
                  <button
                    key={item.id}
                    className={`shop-item ${owned ? 'is-owned' : ''} ${locked ? 'is-locked' : ''}`}
                    onClick={() => (locked ? undefined : item.flat ? navigate(`/world?paint=${item.id}`) : setSelected(item.id))}
                    aria-disabled={locked}
                  >
                    <span className="shop-item__art">
                      <IsoThumb id={item.id} size={84} />
                    </span>
                    <span className="shop-item__name">{item.name}</span>
                    {!item.landmark && count > 0 && <span className="shop-item__count">יש לך {count}</span>}
                    {locked ? (
                      <span className="shop-item__tag">
                        <IconLock size={13} />
                        ברמה {item.minLevel}
                      </span>
                    ) : owned ? (
                      <span className="shop-item__tag is-owned">
                        <IconCheck size={14} />
                        נבנה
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
        ) : (
          next && (
            <section key="next" className={`shop-ch is-${dir}`} role="tabpanel" aria-label={next.name}>
              {(() => {
                const after = CHAPTERS.find((c) => c.id === next.unlockAfter?.chapter);
                const need = next.unlockAfter ? Math.max(0, next.unlockAfter.built - itemsIn(next.unlockAfter.chapter).filter((i) => !i.flat && wallet.owned.has(i.id)).length) : 0;
                const earned = isChapterEarned(next, wallet.owned);
                return (
                  <div className={`shop-next ${earned ? 'is-ready' : ''}`} aria-label="השלב הבא" onClick={() => earned && navigate('/world')}>
                    <IconLock size={18} />
                    <div>
                      <b>השלב הבא: {next.name}</b>
                      <p>
                        {earned && wallet.nextLand !== null
                          ? `אפשר לפתוח אותו בעולם ב־${landPrice(wallet.nextLand)} ★`
                          : next.unlockAfter
                          ? `נפתח אחרי שבונים עוד ${need} ${need === 1 ? 'בניין שונה' : 'בניינים שונים'} ב${(after?.name ?? '').replace(/^ה/, '')}`
                          : 'נפתח כשכל הבניינים בעיר עומדים'}
                      </p>
                    </div>
                  </div>
                );
              })()}
              <p className="shop-next__more">עוד {itemsIn(next.id).filter((i) => !i.flat).length} בניינים מחכים כאן.</p>
            </section>
          )
        )}
      </div>

      <BuildSheet itemId={selected} onClose={() => setSelected(null)} onBuilt={(id) => navigate(`/world?fresh=${id}`)} />
      <Tour open={tour.open} steps={SHOP_TOUR} onClose={tour.close} />
    </div>
  );
}
