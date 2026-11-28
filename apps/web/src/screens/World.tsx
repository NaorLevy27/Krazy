import { CHAPTERS, district, districtAt, FINALE, itemById, landPrice, population, visibleDistricts, type Theme } from '@krazy/economy';
import { CurrencyIndicator, Heart, IconShop, IsoThumb, PrimaryButton, SecondaryButton, Sparkle } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { dailyGames } from '../app/daily';
import { DAILY_DIFFICULTY } from '../app/labels';
import { store } from '../app/store';
import { dailySeed } from '@krazy/game-sdk';
import { streak } from '@krazy/storage';
import type { ChatterContext } from '../world/chatter';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { CityMap, type CityMapHandle, type Ghost } from '../world/CityMap';

const THEME_LABEL: Record<Theme, string> = {
  street: 'רחוב',
  square: 'כיכר',
  garden: 'גן',
  beach: 'חוף',
  meadow: 'אחו',
  forest: 'יער',
  lake: 'אגם',
  market: 'שוק',
};

function lockLabel(index: number): string {
  const d = district(index);
  if (!d.chapter) return `להרחיב את העיר · ${landPrice(index)} ★`;
  const chapter = CHAPTERS.find((c) => c.id === d.chapter)!;
  const prev = CHAPTERS.find((c) => c.id === chapter.unlockAfter?.chapter);
  // ב + הגן = בגן: the definite article folds into the preposition.
  return `${chapter.name}: נפתח אחרי ${chapter.unlockAfter?.built} בניינים ב${(prev?.name ?? '').replace(/^ה/, '')}`;
}

type Mode = { kind: 'view' } | { kind: 'move'; id: string } | { kind: 'place'; purchaseId: string; itemId: string };

export function World() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const map = useRef<CityMapHandle>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: 'view' });
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(params.get('fresh'));
  const [toast, setToast] = useState<string | null>(null);
  const [storeOpen, setStoreOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [lit, setLit] = useState(false);

  const complete = wallet.owned.has(FINALE);

  // What the residents know about her day.
  const [day, setDay] = useState({ streak: 0, dailyLeft: 0 });
  useEffect(() => {
    let alive = true;
    void (async () => {
      const results = await store.results();
      const games = dailyGames();
      const saved = await Promise.all(games.map((g) => store.loadGame(dailySeed(g.meta.id, DAILY_DIFFICULTY))));
      if (alive) setDay({ streak: streak(results), dailyLeft: saved.filter((s) => !s?.solved).length });
    })();
    return () => {
      alive = false;
    };
  }, []);
  const visible = useMemo(() => visibleDistricts(wallet.open), [wallet.open]);
  const [landOpen, setLandOpen] = useState(false);
  const selected = wallet.layout.find((p) => p.id === selectedId);
  const selectedItem = selected ? itemById(selected.itemId) : undefined;

  const locks = useMemo(() => visible.filter((d) => !wallet.open.has(d)).map((d) => ({ district: d, label: lockLabel(d) })), [visible, wallet.open]);

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((t) => (t === text ? null : t)), 1800);
  };

  // Arriving from the shop with a fresh build: fly to it and select it.
  useEffect(() => {
    if (!freshId || !wallet.ready) return;
    const p = wallet.layout.find((x) => x.id === freshId);
    if (p) {
      map.current?.focusTile(p.c, p.r, 1.2);
      setSelectedId(p.id);
      if (p.itemId === FINALE) window.setTimeout(() => setCelebrate(true), 900);
    }
    if (params.has('fresh')) setParams({}, { replace: true });
    const t = window.setTimeout(() => setFreshId(null), 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freshId, wallet.ready]);

  const cancelMode = () => {
    setMode({ kind: 'view' });
    setGhost(null);
  };

  const onTap = (tile: { c: number; r: number }, hitId: string | null) => {
    if (mode.kind === 'place') {
      if (wallet.place(mode.purchaseId, tile.c, tile.r)) {
        setFreshId(mode.purchaseId);
        setSelectedId(mode.purchaseId);
        cancelMode();
      } else say('אי אפשר להציב כאן');
      return;
    }
    if (mode.kind === 'move') {
      if (hitId === mode.id) return;
      if (wallet.move(mode.id, tile.c, tile.r)) cancelMode();
      else say('אי אפשר להזיז לכאן');
      return;
    }
    const k = districtAt(tile.c, tile.r);
    if (!hitId && k !== null && k === wallet.nextLand && !wallet.open.has(k)) {
      setLandOpen(true);
      return;
    }
    setSelectedId(hitId);
  };

  const onDrag = (id: string, tile: { c: number; r: number }, phase: 'start' | 'move' | 'end') => {
    const p = wallet.layout.find((x) => x.id === id);
    if (!p) return;
    if (phase === 'end') {
      const moved = tile.c !== p.c || tile.r !== p.r;
      if (moved && !wallet.move(id, tile.c, tile.r)) say('אי אפשר להזיז לכאן');
      setDraggingId(null);
      setGhost(null);
      if (mode.kind === 'move') setMode({ kind: 'view' });
      return;
    }
    setDraggingId(id);
    setGhost({ itemId: p.itemId, c: tile.c, r: tile.r, ok: wallet.canPlaceAt(p.itemId, tile.c, tile.r, id) });
  };

  const startPlacing = (purchaseId: string, itemId: string) => {
    setStoreOpen(false);
    setSelectedId(null);
    setMode({ kind: 'place', purchaseId, itemId });
  };

  return (
    <div className={`world-city ${mode.kind !== 'view' ? 'is-editing' : ''} ${selected && mode.kind === 'view' ? 'has-tools' : ''}`}>
      <CityMap
        ref={map}
        chatter={
          {
            hour: new Date().getHours(),
            population: population(wallet.layout),
            owned: wallet.owned,
            districts: wallet.open.size,
            stars: wallet.stars,
            nextLandPrice: wallet.nextLand !== null ? landPrice(wallet.nextLand) : null,
            streak: day.streak,
            dailyLeft: day.dailyLeft,
          } satisfies ChatterContext
        }
        layout={wallet.layout}
        open={wallet.open}
        visible={visible}
        locks={locks}
        selectedId={mode.kind === 'move' ? mode.id : selectedId}
        ghost={ghost}
        draggingId={draggingId}
        lit={lit}
        freshId={freshId}
        onTap={onTap}
        onDrag={onDrag}
      />

      <header className="city-hud">
        <div className="city-hud__card">
          <div className="city-hud__row">
            <div className="city-hud__title">
              <h1>העולם שלי</h1>
              <p>
                {wallet.open.size} רובעים · {population(wallet.layout)} תושבים
              </p>
            </div>
            <CurrencyIndicator amount={wallet.stars} />
          </div>
          <div className="city-hud__actions">
            <SecondaryButton small onClick={() => navigate('/shop')}>
              <IconShop size={18} />
              חנות
            </SecondaryButton>
            <SecondaryButton small onClick={() => setStoreOpen(true)}>
              מחסן
              {wallet.stored.length > 0 && <span className="city-hud__badge">{wallet.stored.length}</span>}
            </SecondaryButton>
            {complete && (
              <SecondaryButton small onClick={() => setLit((v) => !v)}>
                {lit ? 'בוקר' : 'ערב'}
              </SecondaryButton>
            )}
          </div>
        </div>
      </header>

      <div className="city-zoom" dir="ltr">
        <button onClick={() => map.current?.zoomBy(1.3)} aria-label="להגדיל">
          +
        </button>
        <button onClick={() => map.current?.zoomBy(1 / 1.3)} aria-label="להקטין">
          −
        </button>
        <button onClick={() => map.current?.overview()} aria-label="מבט על כל העיר">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
        </button>
      </div>

      {toast && (
        <div className="city-toast" role="status">
          {toast}
        </div>
      )}

      {mode.kind !== 'view' && (
        <div className="city-banner">
          <span>{mode.kind === 'place' ? `לגעת במשבצת כדי להציב: ${itemById(mode.itemId)?.name}` : 'לגעת במשבצת או לגרור את הבניין'}</span>
          <button onClick={cancelMode}>ביטול</button>
        </div>
      )}

      {selected && selectedItem && mode.kind === 'view' && (
        <div className="city-tools" role="toolbar" aria-label={selectedItem.name}>
          <div className="city-tools__name">
            <IsoThumb id={selectedItem.id} size={40} lit={lit} />
            <span>{selectedItem.name}</span>
            <button className="city-tools__close" onClick={() => setSelectedId(null)} aria-label="סגירה">
              ✕
            </button>
          </div>
          <div className="city-tools__btns">
            <button onClick={() => setMode({ kind: 'move', id: selected.id })}>להזיז</button>
            <button onClick={() => wallet.flip(selected.id)}>לסובב</button>
            <button
              onClick={() => {
                wallet.store(selected.id);
                setSelectedId(null);
                say('הועבר למחסן');
              }}
            >
              למחסן
            </button>
          </div>
        </div>
      )}

      <Sheet open={storeOpen} onClose={() => setStoreOpen(false)} label="מחסן">
        <div className="store-sheet">
          <h2 className="store-sheet__title">מחסן</h2>
          {wallet.stored.length === 0 ? (
            <p className="store-sheet__empty">המחסן ריק. כל מה שקונים מוצב ישר בעיר.</p>
          ) : (
            <div className="shop-grid">
              {wallet.stored.map((p) => (
                <button key={p.id} className="shop-item" onClick={() => startPlacing(p.id, p.itemId)}>
                  <span className="shop-item__art">
                    <IsoThumb id={p.itemId} size={76} />
                  </span>
                  <span className="shop-item__name">{itemById(p.itemId)?.name}</span>
                  <span className="shop-item__tag is-price is-affordable">להציב</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </Sheet>

      <Sheet open={landOpen} onClose={() => setLandOpen(false)} label="הרחבת העיר">
        {wallet.nextLand !== null &&
          (() => {
            const k = wallet.nextLand;
            const price = landPrice(k);
            const theme = THEME_LABEL[district(k).theme];
            const missing = price - wallet.stars;
            return (
              <div className="build">
                <p className="build__chapter">רובע מספר {k + 1}</p>
                <h2 className="build__name">{theme}</h2>
                <p className="build__blurb">עוד 36 משבצות לבנות עליהן. ואחריו מחכה עוד אחד.</p>
                {missing <= 0 ? (
                  <PrimaryButton
                    block
                    onClick={async () => {
                      const r = await wallet.buyLand(k);
                      if (r.ok) {
                        setLandOpen(false);
                        const d = district(k);
                        map.current?.focusTile(d.cx * 7 + 2.5, d.cy * 7 + 2.5, 0.9);
                        say(`נפתח רובע חדש: ${theme}`);
                      }
                    }}
                  >
                    להרחיב ב-{price} ★
                  </PrimaryButton>
                ) : (
                  <>
                    <div className="build__need">
                      <span>יש לך {wallet.stars} ★</span>
                      <span>חסרים עוד {missing}</span>
                    </div>
                    <PrimaryButton block onClick={() => navigate('/')}>
                      לשחק ולהרוויח כוכבים
                    </PrimaryButton>
                  </>
                )}
                <SecondaryButton block onClick={() => setLandOpen(false)} className="build__close">
                  אחר כך
                </SecondaryButton>
              </div>
            );
          })()}
      </Sheet>

      <Sheet open={celebrate} onClose={() => setCelebrate(false)} label="העולם הושלם">
        <div className="finale">
          <div className="finale__marks" aria-hidden="true">
            <Sparkle size={16} />
            <Heart size={22} filled color="var(--dusty-rose)" />
            <Sparkle size={12} />
          </div>
          <h2 className="finale__title">העולם שלך שלם</h2>
          <p className="finale__text">כל הבניינים עומדים. עכשיו אפשר להדליק את האורות.</p>
          <PrimaryButton
            block
            onClick={() => {
              setLit(true);
              setCelebrate(false);
            }}
          >
            להדליק את האורות
          </PrimaryButton>
        </div>
      </Sheet>

      <TabBar />
    </div>
  );
}
