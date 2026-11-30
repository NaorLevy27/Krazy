import { goalText, CHAPTERS, FRIEND_STAGES, friendBonusId, friendship, district, districtAt, FINALE, isChapterEarned, itemById, landPrice, occupancy, population, townSize, visibleDistricts, byKind, type CityRequest, type DistrictNeed, type Layout, type Theme } from '@krazy/economy';
import { WalletStars } from '../components/WalletStars';
import { Heart, IconShop, IsoThumb, PrimaryButton, SecondaryButton, Sparkle } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { dailyGames } from '../app/daily';
import { DAILY_DIFFICULTY } from '../app/labels';
import { store } from '../app/store';
import { dailySeed } from '@krazy/game-sdk';
import { streak } from '@krazy/storage';
import { nameOf, type ChatterContext } from '../world/chatter';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { Tour } from '../components/Tour';
import { WORLD_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { gx, isBirthday, useSettings } from '../app/settings';
import { Confetti } from '../components/Confetti';
import { HelpButton } from '../components/HelpButton';
import { KindChips, type KindFilter } from '../components/KindChips';
import { useAvatar } from '../app/avatar';
import { useQuests } from '../app/quests';
import { NPC_LOOKS, NPC_ORDER, NPC_SPOTS, NPCS, type NpcId } from '../world/npcs';
import { NpcLine } from '../world/NpcLine';
import { AvatarArt } from '../world/AvatarArt';
import { BuildingCard } from '../world/BuildingCard';
import { cityPolaroid } from '../world/polaroid';
import { deleteDesign, loadDesigns, saveDesign, usable, type Design } from '../app/designs';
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

/** "the street" → "ברחוב": the definite article folds into the preposition. */
const inDistrict = (k: number) => `ב${districtName(k).replace(/^ה/, '')}`;
function districtName(k: number): string {
  const d = district(k);
  return d.chapter ? CHAPTERS.find((c) => c.id === d.chapter)!.name : `ה${THEME_LABEL[d.theme]}`;
}

/** What still needs building before the next district opens, in a few words. */
function shortText(short: readonly DistrictNeed[]): string {
  return short.map((n) => `עוד ${n.need - n.have} ${inDistrict(n.index)}`).join(', ');
}

function lockLabel(index: number, owned: ReadonlySet<string>, short: readonly DistrictNeed[]): string {
  const d = district(index);
  if (short.length) return `🔒 לבנות ${shortText(short)}`;
  if (!d.chapter) return `להרחיב את העיר · ${landPrice(index)} ★`;
  const chapter = CHAPTERS.find((c) => c.id === d.chapter)!;
  // Built enough to open it: now it's for sale.
  if (isChapterEarned(chapter, owned)) return `לפתוח את ${chapter.name} · ${landPrice(index)} ★`;
  const prev = CHAPTERS.find((c) => c.id === chapter.unlockAfter?.chapter);
  // ב + הגן = בגן: the definite article folds into the preposition.
  return `${chapter.name}: נפתח אחרי ${chapter.unlockAfter?.built} בניינים ב${(prev?.name ?? '').replace(/^ה/, '')}`;
}

const NAME_KEY = 'krazy.world.name';
const DEFAULT_NAME = 'העולם שלי';

type Mode = { kind: 'view' } | { kind: 'move'; id: string } | { kind: 'place'; purchaseId: string; itemId: string } | { kind: 'paint'; itemId: string };

export function World() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const tour = useTour('world', true);
  const settings = useSettings();
  const bday = isBirthday(settings.birthday);
  const [params, setParams] = useSearchParams();
  const map = useRef<CityMapHandle>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: 'view' });
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(params.get('fresh'));
  // From the shop's ground pieces (path, grass, flowers): straight into laying them.
  useEffect(() => {
    const paint = params.get('paint');
    if (!paint || !itemById(paint)?.flat) return;
    setMode({ kind: 'paint', itemId: paint });
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [toast, setToast] = useState<string | null>(null);
  const [storeOpen, setStoreOpen] = useState(false);
  const [designOpen, setDesignOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [designing, setDesigning] = useState(false);
  const [undo, setUndo] = useState<Layout | null>(null);
  const [designs, setDesigns] = useState<Design[]>(() => loadDesigns());
  const [designName, setDesignName] = useState('');
  const [celebrate, setCelebrate] = useState(false);
  const [lit, setLit] = useState(false);
  const [requestsOpen, setRequestsOpen] = useState(false);
  // Her city's name, kept on this device.
  const [cityName, setCityName] = useState(() => {
    try {
      return localStorage.getItem(NAME_KEY) || DEFAULT_NAME;
    } catch {
      return DEFAULT_NAME;
    }
  });
  const [naming, setNaming] = useState<string | null>(null);
  const saveName = () => {
    const name = (naming ?? '').trim().slice(0, 24) || DEFAULT_NAME;
    setCityName(name);
    try {
      localStorage.setItem(NAME_KEY, name);
    } catch {
      // Storage may be off; the name lasts this visit.
    }
    setNaming(null);
  };

  const complete = wallet.owned.has(FINALE);
  const pop = population(wallet.layout);
  const size = townSize(pop);
  const ready = wallet.requests.filter((r) => wallet.isDone(r)).length;
  const asking = useMemo(() => wallet.requests.map((r) => ({ resident: r.resident, text: r.text, done: wallet.isDone(r) })), [wallet]);

  const collect = async (r: CityRequest) => {
    const got = await wallet.collect(r.id);
    if (got) say(`תודה מ${nameOf(r.resident)}: +${got} ★`);
  };

  const fulfil = async (r: CityRequest) => {
    if (r.kind === 'land') {
      setRequestsOpen(false);
      setLandOpen(true);
      return;
    }
    const res = await wallet.buy(r.itemId!);
    if (!res.ok) return;
    setRequestsOpen(false);
    if (res.placementId) setFreshId(res.placementId);
    say(`נבנה: ${itemById(r.itemId!)?.name}. אפשר לאסוף את התודה`);
  };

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

  const locks = useMemo(() => visible.filter((d) => !wallet.open.has(d)).map((d) => ({ district: d, label: lockLabel(d, wallet.owned, d === wallet.nextLand ? wallet.landShort : []) })), [visible, wallet.open, wallet.owned, wallet.nextLand, wallet.landShort]);

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((t) => (t === text ? null : t)), 1800);
  };

  // Arriving from the shop with a fresh build: fly to it and select it.
  useEffect(() => {
    if (!freshId || !wallet.ready) return;
    const p = wallet.layout.find((x) => x.id === freshId);
    if (p && !designing) {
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

  /** Lays (or lifts) one ground piece on the tapped tile. */
  const layGround = async (itemId: string, tile: { c: number; r: number }) => {
    const item = itemById(itemId)!;
    // Go by the tile itself: a tap beside a tall building still means the grass it touched.
    const onTile = occupancy(wallet.layout).get(`${tile.c},${tile.r}`);
    const hit = onTile ? wallet.layout.find((p) => p.id === onTile) : undefined;
    if (hit?.itemId === itemId) {
      // A second tap lifts it back into the store, to be laid again for free.
      wallet.store(hit.id);
      return;
    }
    if (hit && itemById(hit.itemId)?.flat) {
      // Another ground piece: swap it for this one.
      wallet.store(hit.id);
    } else if (hit) return say('יש כאן כבר משהו');
    if (!wallet.canPlaceAt(itemId, tile.c, tile.r)) return say(`אי אפשר להניח ${item.name} כאן`);
    const spare = wallet.stored.find((p) => p.itemId === itemId);
    if (spare) {
      wallet.place(spare.id, tile.c, tile.r);
      return;
    }
    const r = await wallet.buyAt(itemId, tile.c, tile.r);
    if (!r.ok) say(r.reason === 'stars' ? `חסרים ${r.missing} ★` : `אי אפשר להניח ${item.name} כאן`);
  };

  // The player stands at her front door: the hill house once it's built, else her first home.
  const avatar = useAvatar();
  const [meOpen, setMeOpen] = useState(false);
  // An instant photo of the city, to share or keep.
  const [photo, setPhoto] = useState<{ url: string; blob: Blob } | null>(null);
  const snap = async () => {
    const svg = document.querySelector<SVGSVGElement>('.city__svg');
    if (!svg) return;
    setSelectedId(null);
    try {
      const date = new Date().toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
      const blob = await cityPolaroid(svg, { title: cityName, line: `${pop} תושבים · ${size.name} · ${date}` });
      setPhoto({ url: URL.createObjectURL(blob), blob });
    } catch {
      say('לא הצלחתי לצלם את העיר');
    }
  };
  const closePhoto = () => {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
  };
  const sharePhoto = async () => {
    if (!photo) return;
    const file = new File([photo.blob], 'krazy-city.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: cityName });
      } catch {
        // Share sheet closed: nothing to do.
      }
    } else savePhoto();
  };
  const savePhoto = () => {
    if (!photo) return;
    const a = document.createElement('a');
    a.href = photo.url;
    a.download = 'krazy-city.png';
    a.click();
  };
  const [cheer, setCheer] = useState(false);
  useEffect(() => {
    if (!freshId) return;
    setCheer(true);
    const t = window.setTimeout(() => setCheer(false), 1800);
    return () => window.clearTimeout(t);
  }, [freshId]);
  const meTile = useMemo(() => {
    const homes = ['hill-house', 'pink-house', 'beach-house'];
    const home = homes.map((id) => wallet.layout.find((p) => p.itemId === id)).find(Boolean) ?? wallet.layout.find((p) => !itemById(p.itemId)?.flat);
    if (!home) return { c: 2, r: 3 };
    const size = itemById(home.itemId)?.size ?? 1;
    const taken = occupancy(wallet.layout);
    const spots = [
      { c: home.c, r: home.r + size },
      { c: home.c + size, r: home.r },
      { c: home.c - 1, r: home.r },
      { c: home.c, r: home.r - 1 },
    ];
    return spots.find((t) => !taken.has(`${t.c},${t.r}`) && districtAt(t.c, t.r) !== null) ?? spots[0]!;
  }, [wallet.layout]);

  // The regulars, each by the first of their buildings she has built.
  const quests = useQuests();
  const [npcOpen, setNpcOpen] = useState<NpcId | null>(null);
  const [siteOpen, setSiteOpen] = useState(false);
  /** Which round-button menu is open: building and design, or the city's places. */
  const [menu, setMenu] = useState<'edit' | 'places' | null>(null);
  const npcs = useMemo(() => {
    const taken = occupancy(wallet.layout);
    const used = new Set([`${meTile.c},${meTile.r}`]);
    const out: { id: NpcId; c: number; r: number; avatar: (typeof NPC_LOOKS)[NpcId]; emoji: string; ready: boolean }[] = [];
    for (const id of NPC_ORDER) {
      const at = NPC_SPOTS[id].map((item) => wallet.layout.find((p) => p.itemId === item)).find(Boolean);
      if (!at) continue;
      const size = itemById(at.itemId)?.size ?? 1;
      const spot = [
        { c: at.c + size, r: at.r },
        { c: at.c, r: at.r + size },
        { c: at.c - 1, r: at.r },
        { c: at.c, r: at.r - 1 },
      ].find((t) => !taken.has(`${t.c},${t.r}`) && !used.has(`${t.c},${t.r}`) && districtAt(t.c, t.r) !== null);
      if (!spot) continue;
      used.add(`${spot.c},${spot.r}`);
      out.push({ id, ...spot, avatar: NPC_LOOKS[id], emoji: NPCS[id].emoji, ready: quests.board.some((s) => s.quest.npc === id && s.done && !s.claimed) });
    }
    return out;
  }, [wallet.layout, meTile, quests.board]);

  const onTap = (tile: { c: number; r: number }, hitId: string | null) => {
    // A tap on the map closes the places menu first.
    if (menu) {
      setMenu(null);
      return;
    }
    if (mode.kind === 'paint') {
      void layGround(mode.itemId, tile);
      return;
    }
    if (mode.kind === 'place') {
      if (wallet.place(mode.purchaseId, tile.c, tile.r)) {
        setFreshId(mode.purchaseId);
        // Laying the city out again: straight back to the tray for the next piece.
        if (!designing) setSelectedId(mode.purchaseId);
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
    const npcHit = !hitId && npcs.find((n) => n.c === tile.c && n.r === tile.r);
    if (npcHit && mode.kind === 'view') {
      setSelectedId(null);
      setNpcOpen(npcHit.id);
      return;
    }
    if (!hitId && meTile && Math.abs(tile.c - meTile.c) + Math.abs(tile.r - meTile.r) <= 1) {
      setSelectedId(null);
      setMeOpen(true);
      return;
    }
    // The project's building site: tell her what it is and what is left.
    if (!hitId && quests.site && tile.c === quests.site.c && tile.r === quests.site.r) {
      setSiteOpen(true);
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

  // The store, one card per thing ("path × 24", not twenty-four cards), sorted by kind.
  const storedGroups = useMemo(() => {
    const kinds = new Map<string, { itemId: string; first: string; count: number }>();
    for (const p of wallet.stored) {
      const k = kinds.get(p.itemId);
      if (k) k.count += 1;
      else kinds.set(p.itemId, { itemId: p.itemId, first: p.id, count: 1 });
    }
    return byKind([...kinds.values()], (k) => itemById(k.itemId));
  }, [wallet.stored]);
  const [storeKind, setStoreKind] = useState<KindFilter>('all');
  const storeShown: KindFilter = storeKind === 'all' || storedGroups.some((g) => g.kind === storeKind) ? storeKind : 'all';

  /** Everything back to the store, and the tray opens to lay the city out again. */
  const startOver = () => {
    setUndo(wallet.clearLayout());
    setConfirmReset(false);
    setDesignOpen(false);
    setSelectedId(null);
    cancelMode();
    setDesigning(true);
    map.current?.overview();
  };

  /** Auto-build by area: the whole city, or just what waits in storage. Undo stays one tap away. */
  const autoArrange = (everything: boolean) => {
    const { before, placed } = wallet.autoBuild(everything);
    setUndo(before);
    setDesignOpen(false);
    setStoreOpen(false);
    setConfirmReset(false);
    setSelectedId(null);
    cancelMode();
    setDesigning(true);
    map.current?.overview();
    say(placed ? `${placed} דברים הוצבו לפי אזורים ✨` : 'אין מקום פנוי. אפשר לפתוח רובע חדש');
  };

  const pickStored = (first: string, itemId: string) => {
    setStoreOpen(false);
    setSelectedId(null);
    if (itemById(itemId)?.flat) setMode({ kind: 'paint', itemId });
    else setMode({ kind: 'place', purchaseId: first, itemId });
  };

  const applyDesign = (d: Design) => {
    const owned = new Set(wallet.purchases.map((p) => p.id));
    setUndo(wallet.layout);
    wallet.restoreLayout(usable(d, owned));
    setDesignOpen(false);
    setDesigning(false);
    say(`העיצוב "${d.name}" הוצב`);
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
            population: pop,
            owned: wallet.owned,
            districts: wallet.open.size,
            stars: wallet.stars,
            nextLandPrice: wallet.nextLand !== null ? landPrice(wallet.nextLand) : null,
            streak: day.streak,
            dailyLeft: day.dailyLeft,
            birthday: bday,
            name: settings.name.trim(),
          } satisfies ChatterContext
        }
        layout={wallet.layout}
        levels={wallet.levels}
        me={mode.kind === 'view' ? { ...meTile, avatar, cheer, name: settings.name.trim() || 'אני' } : null}
        npcs={mode.kind === 'view' ? npcs : []}
        site={quests.site ? { c: quests.site.c, r: quests.site.r, stage: quests.site.stage, itemId: quests.site.status.quest.gift! } : null}
        asking={asking}
        editing={mode.kind !== 'view'}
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
              <h1>
                <button className="city-hud__name" onClick={() => setNaming(cityName === DEFAULT_NAME ? '' : cityName)} aria-label={`${cityName}, לשנות את השם`}>
                  {cityName}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 20h4L19 9l-4-4L4 16z" />
                  </svg>
                </button>
              </h1>
              <p>
                {wallet.open.size} רובעים ·{' '}
                <button className="city-hud__level" onClick={() => navigate('/progress')} aria-label={`רמת העיר ${wallet.city.level}`}>
                  רמה {wallet.city.level}
                  <span className="city-hud__xp">
                    <span style={{ width: `${Math.round(wallet.city.progress * 100)}%` }} />
                  </span>
                </button>
              </p>
            </div>
            <span className="head-end">
              <HelpButton onClick={tour.start} />
              <WalletStars />
            </span>
          </div>
          <div className="city-pop" role="meter" aria-valuemin={0} aria-valuemax={size.next?.at ?? pop} aria-valuenow={pop} aria-label={`${pop} תושבים, ${size.name}`}>
            <div className="city-pop__top">
              <span className="city-pop__count">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="9" cy="7.5" r="3.4" />
                  <path d="M2.5 19.5a6.5 6.5 0 0113 0z" />
                  <circle cx="17" cy="8.5" r="2.7" opacity="0.6" />
                  <path d="M15.6 13.6a5.4 5.4 0 016.4 5.9h-4.6a8 8 0 00-1.8-5.9z" opacity="0.6" />
                </svg>
                <b>{pop}</b> תושבים
              </span>
              <span className="city-pop__size">{size.name}</span>
            </div>
            <span className="city-pop__bar">
              <span style={{ width: `${Math.round(size.progress * 100)}%` }} />
            </span>
            <span className="city-pop__next">{size.next ? `עוד ${size.missing} תושבים ל${size.next.name}` : 'העיר בגודל המרבי'}</span>
          </div>
          {bday && (
            <div className="bday-banner" role="status">
              🎂 יום הולדת שמח{settings.name.trim() ? `, ${settings.name.trim()}` : ''}! כל העיירה חוגגת
            </div>
          )}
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

      <div className="city-fab">
        <button className={`city-fab__btn ${menu === 'places' ? 'is-on' : ''}`} onClick={() => setMenu((m) => (m === 'places' ? null : 'places'))} aria-label="מקומות בעיר" aria-expanded={menu === 'places'}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
          {ready + quests.ready > 0 && <i className="is-hot">{ready + quests.ready}</i>}
        </button>
        <button className={`city-fab__btn ${menu === 'edit' ? 'is-on' : ''}`} onClick={() => setMenu((m) => (m === 'edit' ? null : 'edit'))} aria-label="לבנות ולעצב" aria-expanded={menu === 'edit'}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 20h4L19 9l-4-4L4 16z" />
            <path d="M13.5 6.5l4 4" />
          </svg>
          {wallet.stored.length > 0 && <i>{wallet.stored.length}</i>}
        </button>
      </div>

      {menu && (
        <div className="places city-menu" role="menu" aria-label={menu === 'edit' ? 'לבנות ולעצב' : 'מקומות בעיר'}>
          <p className="city-menu__title">{menu === 'edit' ? 'לבנות ולעצב' : 'מקומות בעיר'}</p>
          {(menu === 'edit' ? EDIT_ITEMS : PLACES.filter((pl) => (!pl.needs || wallet.owned.has(pl.needs)) && (pl.id !== 'lights' || complete))).map((pl) => {
            const badge = pl.id === 'quests' ? quests.ready : pl.id === 'requests' ? ready || wallet.requests.length : pl.id === 'storage' ? wallet.stored.length : 0;
            const blurb =
              pl.id === 'quests' && quests.ready ? `${quests.ready} מחכות לאיסוף` : pl.id === 'progress' ? `רמה ${wallet.city.level}` : pl.id === 'storage' ? (wallet.stored.length ? `${wallet.stored.length} מחכים להצבה` : 'ריק כרגע') : pl.blurb;
            return (
              <button
                key={pl.id}
                role="menuitem"
                className="places__item"
                onClick={() => {
                  setMenu(null);
                  if (pl.id === 'photo') void snap();
                  else if (pl.id === 'lights') setLit((v) => !v);
                  else if (pl.id === 'requests') setRequestsOpen(true);
                  else if (pl.id === 'storage') setStoreOpen(true);
                  else if (pl.id === 'design') setDesignOpen(true);
                  else if (pl.id === 'move') say(gx('[נגעי|גע] בפריט בעיר: אפשר להזיז, לסובב או להחזיר למחסן'));
                  else navigate(pl.to!);
                }}
              >
                <span className="places__emoji" aria-hidden="true">
                  {pl.emoji}
                </span>
                <span className="places__text">
                  <b>{pl.id === 'lights' ? (lit ? 'בוקר בעיר' : 'ערב בעיר') : pl.name}</b>
                  {blurb && <small>{blurb}</small>}
                </span>
                {badge > 0 && <i className="places__badge">{badge}</i>}
              </button>
            );
          })}
          {menu === 'places' && !wallet.owned.has('arcade') && <p className="places__hint">{gx('ארקייד, מוזיאון ומצפה כוכבים יופיעו כאן [כשתבני|כשתבנה] אותם בעיר.')}</p>}
        </div>
      )}

      {toast && (
        <div className="city-toast" role="status">
          {toast}
        </div>
      )}

      {mode.kind !== 'view' && (
        <div className="city-banner">
          <span>
            {mode.kind === 'paint'
              ? (() => {
                  const left = wallet.stored.filter((p) => p.itemId === mode.itemId).length;
                  const name = itemById(mode.itemId)?.name;
                  return left ? `נגיעה במשבצת מניחה ${name} מהמחסן (נשארו ${left}), נגיעה נוספת מרימה` : `נגיעה במשבצת מניחה ${name} (${itemById(mode.itemId)?.price} ★), נגיעה נוספת מרימה`;
                })()
              : mode.kind === 'place'
                ? `לגעת במשבצת כדי להציב: ${itemById(mode.itemId)?.name}`
                : 'לגעת במשבצת או לגרור את הבניין'}
          </span>
          {mode.kind === 'paint' && (
            <span className="city-banner__kinds" role="radiogroup" aria-label="מה מניחים">
              {['path', 'grass', 'wildflowers'].map((id) => (
                <button key={id} role="radio" aria-checked={mode.itemId === id} className={mode.itemId === id ? 'is-on' : ''} onClick={() => setMode({ kind: 'paint', itemId: id })}>
                  <IsoThumb id={id} size={30} />
                </button>
              ))}
            </span>
          )}
          <button onClick={cancelMode}>{mode.kind === 'paint' ? 'סיום' : 'ביטול'}</button>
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
          <BuildingCard placementId={selected.id} itemId={selectedItem.id} onSay={say} />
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

      <Sheet open={photo !== null} onClose={closePhoto} label="תמונה של העיר">
        <div className="polaroid">
          {photo && <img src={photo.url} alt={`תמונה של ${cityName}`} className="polaroid__img" />}
          <div className="design__row">
            <PrimaryButton onClick={() => void sharePhoto()}>לשתף</PrimaryButton>
            <SecondaryButton onClick={savePhoto}>לשמור</SecondaryButton>
          </div>
        </div>
      </Sheet>

      <Sheet open={siteOpen} onClose={() => setSiteOpen(false)} label="אתר בנייה">
        {quests.site && (() => {
          const st = quests.site;
          const q = st.status.quest;
          const gift = itemById(q.gift!);
          const STAGE = ['מגרש מגודר', 'פיגומים', 'חצי בנוי', 'מוכן לפתיחה'];
          return (
            <div className="build">
              <p className="build__chapter">🚧 הפרויקט של מאיה · שלב {Math.min(3, st.stage + 1)} מתוך 3</p>
              <h2 className="build__name">{q.title}</h2>
              <p className="build__blurb">
                {st.stage === 3
                  ? gx(`הכול מוכן! [אספי|אסוף] את הפרויקט, ו${gift?.name ?? 'המבנה'} ייפתח כאן בדיוק, במקום האתר.`)
                  : `כאן יעמוד ${gift?.name ?? 'מבנה חדש'}. עכשיו: ${STAGE[st.stage]}. ככל שהמשימות מתקדמות, הבנייה עולה.`}
              </p>
              <span className="friend__bar" style={{ width: '100%' }}>
                <span style={{ width: `${Math.round(st.share * 100)}%` }} />
              </span>
              <ul className="land__need">
                {st.status.progress.map((p, i) => (
                  <li key={i}>
                    <span>{goalText(p.goal)}</span>
                    <span className="land__bar">
                      <span style={{ width: `${Math.round(Math.min(1, p.value / p.target) * 100)}%` }} />
                    </span>
                    <b>
                      {Math.min(p.value, p.target)}/{p.target}
                    </b>
                  </li>
                ))}
              </ul>
              {st.status.done ? (
                <PrimaryButton
                  block
                  onClick={async () => {
                    const ok = await quests.claim(st.status);
                    setSiteOpen(false);
                    if (ok) say(`🎉 ${gift?.name ?? 'המבנה'} נפתח בעיר! +${q.reward} ★`);
                  }}
                >
                  לפתוח את {gift?.name ?? 'המבנה'} (+{q.reward} ★)
                </PrimaryButton>
              ) : (
                <PrimaryButton block onClick={() => navigate('/')}>
                  לשחק ולהתקדם
                </PrimaryButton>
              )}
              <SecondaryButton block onClick={() => setSiteOpen(false)} className="build__close">
                אחר כך
              </SecondaryButton>
            </div>
          );
        })()}
      </Sheet>

      <Sheet open={npcOpen !== null} onClose={() => setNpcOpen(null)} label="שיחה">
        {npcOpen && (
          <div className="npc-talk">
            <svg viewBox="-34 -78 68 84" width={84} height={104} aria-hidden="true">
              <AvatarArt a={NPC_LOOKS[npcOpen]} mayor={false} />
            </svg>
            <NpcLine who={npcOpen} text={gx(NPCS[npcOpen].hello[Math.floor(Date.now() / 60_000) % NPCS[npcOpen].hello.length]!)} />
            {(() => {
              const f = friendship(npcOpen, wallet.bonusIds);
              // Every stage reached and not yet thanked for: one thank-you each, paid once.
              const owed = FRIEND_STAGES.map((st, i) => ({ st, i })).filter(({ st, i }) => i > 0 && i <= f.stage && st.gift > 0 && !wallet.bonusIds.has(friendBonusId(npcOpen, i)));
              return (
                <div className="friend">
                  <div className="friend__top">
                    <b>💗 {FRIEND_STAGES[f.stage]!.name}</b>
                    <small>{f.next ? `עוד ${f.next.at - f.points} משימות של ${NPCS[npcOpen].name} עד ״${f.next.name}״` : 'הכי קרובים שיש'}</small>
                  </div>
                  <span className="friend__bar">
                    <span style={{ width: `${Math.round(f.progress * 100)}%` }} />
                  </span>
                  {owed.length > 0 && (
                    <PrimaryButton
                      small
                      onClick={() => {
                        for (const { st, i } of owed) void wallet.claim(friendBonusId(npcOpen, i), st.gift, 'quest');
                        say(`${NPCS[npcOpen].name}: תודה! +${owed.reduce((n, o) => n + o.st.gift, 0)} ★`);
                      }}
                    >
                      לקבל את התודה (+{owed.reduce((n, o) => n + o.st.gift, 0)} ★)
                    </PrimaryButton>
                  )}
                </div>
              );
            })()}
            {quests.board
              .filter((s) => s.quest.npc === npcOpen)
              .slice(0, 2)
              .map((s) => (
                <p key={s.quest.id} className="npc-talk__quest">
                  <b>{s.done && !s.claimed ? '✓ ' : ''}{s.quest.title}</b>
                  <small>
                    {s.progress.map((p) => `${p.value}/${p.target}`).join(' · ')} · {s.quest.reward} ★
                  </small>
                </p>
              ))}
            <div className="design__row">
              <PrimaryButton onClick={() => navigate('/quests')}>{quests.board.some((s) => s.quest.npc === npcOpen && s.done && !s.claimed) ? 'לאסוף את הפרס' : 'למשימות'}</PrimaryButton>
              <SecondaryButton onClick={() => setNpcOpen(null)}>אולי אחר כך</SecondaryButton>
            </div>
          </div>
        )}
      </Sheet>

      <Sheet open={meOpen} onClose={() => setMeOpen(false)} label="הדמות שלי">
        <div className="me-card">
          <svg viewBox="-34 -78 68 84" width={92} height={114} aria-hidden="true">
            <AvatarArt a={avatar} cheer />
          </svg>
          <div>
            <h2 className="build__name">👑 ראש העיר{settings.name.trim() ? ` ${settings.name.trim()}` : ''}</h2>
            <p className="build__blurb">{gx(`ראש העיר של ${cityName}, ברמה ${wallet.city.level}. [גרה|גר] כאן, ליד הבית. אפשר לשנות [לה|לו] בגדים, שיער וכובע, או להיכנס הביתה.`)}</p>
          </div>
          <PrimaryButton block onClick={() => navigate('/me')}>
            לעצב את הדמות
          </PrimaryButton>
          <SecondaryButton block onClick={() => navigate('/profile')}>
            הפרופיל שלי
          </SecondaryButton>
          <SecondaryButton block onClick={() => navigate('/house')}>
            להיכנס הביתה
          </SecondaryButton>
        </div>
      </Sheet>

      <Sheet
        open={designOpen}
        onClose={() => {
          setDesignOpen(false);
          setConfirmReset(false);
        }}
        label="עיצוב העיר"
      >
        <div className="design">
          <h2 className="store-sheet__title">עיצוב העיר</h2>

          <section className="design__card">
            <h3>בנייה אוטומטית לפי אזורים</h3>
            <p>כל דבר הולך לאזור שלו: דברי הגן לגן, דברי החוף לחוף. בניינים לאורך הרחובות, עצים ופרחים באמצע, ספסלים ופנסים ליד הבתים. אפשר לבטל מיד.</p>
            <div className="design__row">
              <PrimaryButton onClick={() => autoArrange(true)} disabled={wallet.layout.length + wallet.stored.length === 0}>
                לסדר את כל העיר
              </PrimaryButton>
              <SecondaryButton onClick={() => autoArrange(false)} disabled={wallet.stored.length === 0}>
                רק מהמחסן ({wallet.stored.length})
              </SecondaryButton>
            </div>
          </section>

          <section className="design__card">
            <h3>לבנות מההתחלה</h3>
            <p>כל הבניינים, השבילים והפרחים חוזרים למחסן, ומציבים אותם מחדש אחד אחרי השני, איפה שרוצים. שום דבר לא נמחק והכוכבים נשארים.</p>
            {confirmReset ? (
              <div className="design__row">
                <PrimaryButton onClick={startOver}>כן, לפנות את העיר</PrimaryButton>
                <SecondaryButton onClick={() => setConfirmReset(false)}>ביטול</SecondaryButton>
              </div>
            ) : (
              <SecondaryButton block onClick={() => setConfirmReset(true)} disabled={wallet.layout.length === 0}>
                לפנות ולהתחיל מאפס
              </SecondaryButton>
            )}
          </section>

          <section className="design__card">
            <h3>עיצובים שמורים</h3>
            <p>שומרים את העיר כמו שהיא, ואפשר לחזור לעיצוב הזה מתי שרוצים.</p>
            <form
              className="design__row"
              onSubmit={(e) => {
                e.preventDefault();
                setDesigns(saveDesign(designName || `עיצוב ${designs.length + 1}`, wallet.layout));
                setDesignName('');
                say('העיצוב נשמר');
              }}
            >
              <input className="city-name__input" value={designName} onChange={(e) => setDesignName(e.target.value)} placeholder={`עיצוב ${designs.length + 1}`} maxLength={24} dir="rtl" aria-label="שם לעיצוב" />
              <button type="submit" className="settings__save" disabled={wallet.layout.length === 0}>
                לשמור
              </button>
            </form>
            {designs.length > 0 && (
              <ul className="design__list">
                {designs.map((d) => (
                  <li key={d.id}>
                    <span className="design__name">
                      <b>{d.name}</b>
                      <small>
                        {d.layout.length} פריטים · {new Date(d.at).toLocaleDateString('he-IL', { day: 'numeric', month: 'short' })}
                      </small>
                    </span>
                    <button className="design__use" onClick={() => applyDesign(d)}>
                      להציב
                    </button>
                    <button className="design__del" onClick={() => setDesigns(deleteDesign(d.id))} aria-label={`למחוק את ${d.name}`}>
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {undo && (
            <button
              className="redo__undo"
              onClick={() => {
                wallet.restoreLayout(undo);
                setUndo(null);
                setDesigning(false);
                setDesignOpen(false);
              }}
            >
              להחזיר את העיר כמו שהייתה לפני רגע
            </button>
          )}
        </div>
      </Sheet>

      <Sheet open={storeOpen} onClose={() => setStoreOpen(false)} label="מחסן">
        <div className="store-sheet">
          <h2 className="store-sheet__title">מחסן</h2>
          {storedGroups.length === 0 ? (
            <p className="store-sheet__empty">המחסן ריק. כל מה שקונים מוצב ישר בעיר.</p>
          ) : (
            <>
              <SecondaryButton block small onClick={() => autoArrange(false)}>
                ✨ להציב הכול אוטומטית לפי אזורים
              </SecondaryButton>
              <KindChips kinds={storedGroups.map((g) => ({ kind: g.kind, count: g.items.reduce((n, k) => n + k.count, 0) }))} value={storeShown} onChange={setStoreKind} />
              <div className="shop-grid">
                {(storeShown === 'all' ? storedGroups.flatMap((g) => g.items) : storedGroups.find((g) => g.kind === storeShown)!.items).map((k) => (
                  <button key={k.itemId} className="shop-item" onClick={() => pickStored(k.first, k.itemId)}>
                    <span className="shop-item__art">
                      <IsoThumb id={k.itemId} size={76} />
                      {k.count > 1 && <span className="store-count">×{k.count}</span>}
                    </span>
                    <span className="shop-item__name">{itemById(k.itemId)?.name}</span>
                    <span className="shop-item__tag is-price is-affordable">{itemById(k.itemId)?.flat ? 'לפרוס' : 'להציב'}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </Sheet>

      <Sheet open={naming !== null} onClose={() => setNaming(null)} label="שם לעולם">
        <form
          className="build city-name"
          onSubmit={(e) => {
            e.preventDefault();
            saveName();
          }}
        >
          <h2 className="build__name">איך קוראים לעולם שלך?</h2>
          <input
            className="city-name__input"
            value={naming ?? ''}
            onChange={(e) => setNaming(e.target.value)}
            placeholder={DEFAULT_NAME}
            maxLength={24}
            autoFocus
            dir="rtl"
          />
          <PrimaryButton block type="submit">
            לשמור
          </PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={requestsOpen} onClose={() => setRequestsOpen(false)} label="בקשות התושבים">
        <div className="asks">
          <h2 className="store-sheet__title">בקשות התושבים</h2>
          {wallet.requests.length === 0 ? (
            <p className="store-sheet__empty">{pop === 0 ? 'עוד אין תושבים. בית ראשון יביא את המשפחה הראשונה.' : 'כולם מרוצים כרגע. בקשה חדשה תגיע בקרוב.'}</p>
          ) : (
            <ul className="asks__list">
              {wallet.requests.map((r) => {
                const done = wallet.isDone(r);
                const item = r.itemId ? itemById(r.itemId) : undefined;
                const price = r.kind === 'land' ? (wallet.nextLand !== null ? landPrice(wallet.nextLand) : 0) : (item?.price ?? 0);
                const check = r.kind === 'build' ? wallet.check(r.itemId!) : null;
                return (
                  <li key={r.id} className={`asks__item ${done ? 'is-done' : ''}`}>
                    <span className="asks__art">
                      {item ? <IsoThumb id={item.id} size={52} /> : <span className="asks__land" aria-hidden="true">🗺️</span>}
                    </span>
                    <span className="asks__body">
                      <b>{nameOf(r.resident)}</b>
                      <span>״{r.text}״</span>
                      <small>
                        {item ? item.name : 'רובע חדש'} · תודה של {r.reward} ★
                      </small>
                    </span>
                    {done ? (
                      <PrimaryButton small onClick={() => void collect(r)}>
                        לאסוף {r.reward} ★
                      </PrimaryButton>
                    ) : r.kind === 'land' ? (
                      <SecondaryButton small onClick={() => void fulfil(r)}>
                        להרחיב
                      </SecondaryButton>
                    ) : check?.ok ? (
                      <SecondaryButton small onClick={() => void fulfil(r)}>
                        לבנות ב-{price} ★
                      </SecondaryButton>
                    ) : (
                      <span className="asks__need">{check && !check.ok && check.reason === 'stars' ? `חסרים ${check.missing} ★` : 'עוד לא זמין'}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="asks__hint">תושבים עם סימן ! מעל הראש מחכים למשהו. נגיעה בהם והם יספרו מה.</p>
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
                <h2 className="build__name">{district(k).chapter ? CHAPTERS.find((c) => c.id === district(k).chapter)!.name : theme}</h2>
                <p className="build__blurb">
                  {district(k).chapter
                    ? `${CHAPTERS.find((c) => c.id === district(k).chapter)!.tagline}. רובע חדש, ואיתו בניינים חדשים בחנות.`
                    : 'עוד 36 משבצות לבנות עליהן. ואחריו מחכה עוד אחד.'}
                </p>
                {wallet.landShort.length > 0 ? (
                  <>
                    <p className="build__blurb">{gx('קודם [בני|בנה] עוד קצת ברובעים שכבר פתוחים, ואז העיר תוכל לגדול:')}</p>
                    <ul className="land__need">
                      {wallet.landShort.map((n) => (
                        <li key={n.index}>
                          <span>{districtName(n.index)}</span>
                          <span className="land__bar">
                            <span style={{ width: `${Math.round((n.have / n.need) * 100)}%` }} />
                          </span>
                          <b>
                            {n.have}/{n.need}
                          </b>
                        </li>
                      ))}
                    </ul>
                    <PrimaryButton block onClick={() => (setLandOpen(false), wallet.stored.length ? setStoreOpen(true) : navigate('/shop'))}>
                      {wallet.stored.length ? 'להציב מהמחסן' : 'לחנות'}
                    </PrimaryButton>
                  </>
                ) : missing <= 0 ? (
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

      {designing && mode.kind === 'view' && !selected && (
        <div className="design-tray" role="region" aria-label="מציבים מחדש">
          <div className="design-tray__head">
            <b>{wallet.stored.length ? `נשארו במחסן ${wallet.stored.length}` : 'הכול מוצב ✨'}</b>
            <span>
              {undo && (
                <button
                  className="redo__undo"
                  onClick={() => {
                    wallet.restoreLayout(undo);
                    setUndo(null);
                    setDesigning(false);
                  }}
                >
                  לבטל
                </button>
              )}
              {wallet.stored.length > 0 && (
                <button className="redo__undo" onClick={() => autoArrange(false)}>
                  ✨ אוטומטי
                </button>
              )}
              <button className="design-tray__done" onClick={() => setDesigning(false)}>
                סיום
              </button>
            </span>
          </div>
          {wallet.stored.length > 0 && (
            <div className="design-tray__list">
              {storedGroups.flatMap((g) => g.items).map((k) => (
                <button key={k.itemId} onClick={() => pickStored(k.first, k.itemId)}>
                  <IsoThumb id={k.itemId} size={46} />
                  {k.count > 1 && <span className="store-count">×{k.count}</span>}
                  <small>{itemById(k.itemId)?.name}</small>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {bday && <Confetti />}
      <TabBar />
      <Tour open={tour.open} steps={WORLD_TOUR} onClose={tour.close} finish={{ label: 'למדריך המלא', onClick: () => navigate('/guide') }} />
    </div>
  );
}

/** One labelled action in the city's dock: an icon with its name under it, so nothing is a guess. */
function DockBtn({ label, icon, onClick, badge = 0, hot = false, active = false }: { label: string; icon: React.ReactNode; onClick(): void; badge?: number; hot?: boolean; active?: boolean }) {
  return (
    <button className={`city-dock__btn ${active ? 'is-active' : ''}`} onClick={onClick} aria-expanded={active || undefined}>
      <span className="city-dock__icon">
        {(icon as { type?: unknown }).type === 'path' ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {icon}
          </svg>
        ) : (
          icon
        )}
        {badge > 0 && <i className={hot ? 'is-hot' : ''}>{badge}</i>}
      </span>
      <span className="city-dock__label">{label}</span>
    </button>
  );
}

/** The places menu: every venue and shortcut of the city in one list, the ones built only. */
const PLACES: readonly { id: string; emoji: string; name: string; blurb: string; to?: string; needs?: string }[] = [
  { id: 'requests', emoji: '💌', name: 'בקשות התושבים', blurb: 'מה ביקשו, ומה מוכן לאיסוף' },
  { id: 'arcade', emoji: '🕹️', name: 'הארקייד', blurb: 'מכונות, כרטיסים ופרסים', to: '/arcade', needs: 'arcade' },
  { id: 'museum', emoji: '🖼️', name: 'המוזיאון', blurb: 'אוספים, שיאים וגביעים', to: '/museum', needs: 'museum' },
  { id: 'observatory', emoji: '🔭', name: 'מצפה הכוכבים', blurb: 'כמה רחוק הגעת', to: '/progress', needs: 'observatory' },
  { id: 'house', emoji: '🏡', name: 'הבית שלי', blurb: 'רהיטים, בובות ומדפים', to: '/house' },
  { id: 'me', emoji: '👗', name: 'הארון', blurb: 'בגדים, שיער וכובעים', to: '/me' },
  { id: 'quests', emoji: '📜', name: 'משימות', blurb: 'פרויקטים ואבני דרך', to: '/quests' },
  { id: 'progress', emoji: '📈', name: 'התקדמות העיר', blurb: '', to: '/progress' },
  { id: 'photo', emoji: '📸', name: 'צילום העיר', blurb: 'תמונה במסגרת לשמור או לשתף' },
  { id: 'lights', emoji: '🌙', name: 'ערב בעיר', blurb: 'להדליק או לכבות את האורות' },
];

/** The pencil's menu: everything about adding, moving and laying out the city. */
const EDIT_ITEMS: readonly { id: string; emoji: string; name: string; blurb: string; to?: string; needs?: string }[] = [
  { id: 'shop', emoji: '🛍️', name: 'חנות', blurb: 'לקנות ולהוסיף דברים לעיר', to: '/shop' },
  { id: 'storage', emoji: '📦', name: 'מחסן', blurb: '' },
  { id: 'move', emoji: '✋', name: 'להזיז או להסיר', blurb: 'נוגעים בפריט בעיר, והכלים נפתחים' },
  { id: 'design', emoji: '🗂️', name: 'עיצוב העיר', blurb: 'בנייה אוטומטית, מאפס, ועיצובים שמורים' },
];
