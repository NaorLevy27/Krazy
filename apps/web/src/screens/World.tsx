import { city as rules, CITY, CITY_KINDS, FRIEND_STAGES, friendBonusId, friendship, district, districtAt, FINALE, isCityKind, itemById, occupancy, population, REQUEST_THANKS, townSize, visibleDistricts, byKind, workSpot, type CityKind, type CityRequest, type CityTarget, type Layout } from '@krazy/economy';
import { Heart, IconShop, IsoThumb, PrimaryButton, SecondaryButton, Sparkle, IconPencil, IconExpand, PixelSign } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { dailyGames } from '../app/daily';
import { dailyPick, useDailyLevel } from '../app/dailyLevel';
import { store } from '../app/store';
import { streak } from '@krazy/storage';
import { nameOf, type ChatterContext } from '../world/chatter';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { Tour } from '../components/Tour';
import { FIRST, WORLD_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { gx, isBirthday, useSettings } from '../app/settings';
import { Confetti } from '../components/Confetti';
import { KindChips, type KindFilter } from '../components/KindChips';
import { useAvatar } from '../app/avatar';
import { useQuests } from '../app/quests';
import { MAYOR_LINES, NPC_LOOKS, NPC_ORDER, NPCS, type NpcId } from '../world/npcs';
import { NpcLine } from '../world/NpcLine';
import { AvatarArt, lookOf } from '../world/AvatarArt';
import type { CastMember } from '../world/Residents';
import { BuildingCard } from '../world/BuildingCard';
import { cityPolaroid } from '../world/polaroid';
import { deleteDesign, loadDesigns, saveDesign, usable, type Design } from '../app/designs';
import { CityMap, type CityMapHandle, type Ghost } from '../world/CityMap';
import { countOf } from '../app/labels';
import { cityNow, loadCity, startWork, useCity } from '../online/city';
import { CityCard, collectFrom } from '../world/CityCard';
import { CityMarks, WORTH, type Float } from '../world/CityMarks';
import { Builders, GoalStrip, ResourceBar } from '../world/CityHud';
import { WorkBar } from '../world/WorkBar';
import { WorksSheet } from '../world/WorksSheet';
import { districtName, plus, RESOURCE, targetName } from '../world/cityText';
import { sfx } from '../app/sound';
import { dockBadge, MENU_HINT, MENU_TITLE, menuActions, menuItems, type MenuContext, type MenuItem, type MenuKind } from '../world/cityMenus';

/** What the sign over the next district says. */
function lockLabel(index: number, hall: number, opening: boolean): string {
  const p = rules.priceOf('land', index)!;
  if (opening) return `👷 מפנים את ${districtName(index)}`;
  return hall < p.hall ? `${districtName(index)} · עירייה ברמה ${p.hall}` : `לפתוח את ${districtName(index)}`;
}

const NAME_KEY = 'krazy.world.name';
const DEFAULT_NAME = 'העולם שלי';

type Mode = { kind: 'view' } | { kind: 'move'; id: string } | { kind: 'place'; purchaseId: string; itemId: string } | { kind: 'paint'; itemId: string } | { kind: 'raise'; target: CityKind; c: number; r: number };

export function World() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const tour = useTour('city', true);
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
  const [party, setParty] = useState(false);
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
  const { city } = useCity();
  const people = city ? rules.peopleOf(city) : { housed: 0, waiting: 0, wanting: 0 };
  const pop = population(wallet.layout, people.housed);
  const size = townSize(pop);
  const ready = wallet.requests.filter((r) => wallet.isDone(r)).length;
  const asking = useMemo(() => wallet.requests.map((r) => ({ resident: r.resident, text: r.text, done: wallet.isDone(r) })), [wallet]);

  const collect = async (r: CityRequest) => {
    const got = await wallet.collect(r.id);
    say(got ? `תודה מ${nameOf(r.resident)}: ${plus(got.wood)} עץ, ${plus(got.stone)} אבן` : `תודה מ${nameOf(r.resident)}! 💛`);
  };

  const fulfil = async (r: CityRequest) => {
    const res = await wallet.buy(r.itemId!);
    if (!res.ok) {
      say(res.reason === 'stars' ? `חסרים ${res.missing} ★ בשביל ${itemById(r.itemId!)?.name}` : `${itemById(r.itemId!)?.name} עוד לא זמין לבנייה`);
      return;
    }
    setRequestsOpen(false);
    if (res.placementId) setFreshId(res.placementId);
    say(`נבנה: ${itemById(r.itemId!)?.name}. אפשר לאסוף את התודה`);
  };

  const [dayLevel] = useDailyLevel();
  // What the residents know about her day.
  const [day, setDay] = useState({ streak: 0, dailyLeft: 0 });
  useEffect(() => {
    let alive = true;
    void (async () => {
      const results = await store.results();
      const games = dailyGames();
      const saved = await Promise.all(games.map((g) => dailyPick(g.meta.id, new Date(), dayLevel).then((p) => p.saved)));
      if (alive) setDay({ streak: streak(results), dailyLeft: saved.filter((s) => !s?.solved).length });
    })();
    return () => {
      alive = false;
    };
  }, []);
  const visible = useMemo(() => visibleDistricts(wallet.open), [wallet.open]);
  const hall = city ? rules.levelOf(city, 'hall') : 1;
  /** The city building (or the next district) whose card is open. */
  const [card, setCard] = useState<CityTarget | null>(null);
  const [worksOpen, setWorksOpen] = useState(false);
  const [floats, setFloats] = useState<readonly Float[]>([]);
  useEffect(() => {
    void loadCity();
    const back = () => document.visibilityState === 'visible' && void loadCity();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);
  const spotOf = (kind: CityKind) => wallet.layout.find((p) => p.itemId === kind);

  const gather = async (kind: CityKind) => {
    const before = city;
    const hauls = await collectFrom(kind);
    if (!hauls) return say('אין חיבור כרגע. שום דבר לא הולך לאיבוד');
    const h = hauls[0];
    // Nothing came: no room, or another phone was here a moment ago.
    if (!h) return say(before && before[CITY.buildings[kind].makes!] >= rules.storageOf(before) ? 'המחסן מלא. אפשר לבנות משהו, או להגדיל אותו' : 'כבר נאסף');
    const id = Date.now();
    setFloats((f) => [...f, { id, kind, text: plus(h.amount) }]);
    window.setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1300);
    if (h.percent) say(`${plus(h.amount)} ${RESOURCE[h.resource]}, כולל בונוס של ${h.percent}%`);
  };

  /** A new building: first where, then it starts. */
  const choosePlace = (kind: CityKind) => {
    const spot = workSpot(wallet.layout, kind, wallet.open);
    setCard(null);
    setWorksOpen(false);
    setSelectedId(null);
    if (!spot) return say('אין מקום פנוי. אפשר להזיז משהו, או לפתוח שכונה');
    setMode({ kind: 'raise', target: kind, ...spot });
    setGhost({ itemId: kind, ...spot, ok: true });
    map.current?.focusTile(spot.c, spot.r, 1.1);
  };
  const [raising, setRaising] = useState(false);
  const raise = async () => {
    if (mode.kind !== 'raise' || raising) return;
    setRaising(true);
    const r = await startWork(mode.target, 1, { c: mode.c, r: mode.r });
    setRaising(false);
    if (!r.ok) return say(r.reason === 'offline' ? 'אין חיבור. שום דבר לא ירד, אפשר לנסות שוב' : r.reason === 'worker' ? 'כל הפועלים עסוקים כרגע' : 'אי אפשר להתחיל כרגע. אולי משהו השתנה במכשיר אחר');
    sfx.hit();
    cancelMode();
    say(`${CITY.buildings[mode.target].name}: הבנייה התחילה`);
  };

  // Work that finished while she was looking: a pop, a sound, and a word.
  const before = useRef(city);
  useEffect(() => {
    const was = before.current;
    before.current = city;
    if (!was || !city) return;
    const done = was.jobs.filter((j) => (j.target === 'land' ? city.land >= j.level : rules.levelOf(city, j.target) >= j.level) && !city.jobs.some((x) => x.target === j.target && x.level === j.level));
    if (!done.length) return;
    const last = done[done.length - 1]!;
    sfx.win();
    setParty(true);
    window.setTimeout(() => setParty(false), 2600);
    const home = last.target !== 'land' && CITY.buildings[last.target].people;
    const moved = home ? home[last.level - 1]! - (home[last.level - 2] ?? 0) : 0;
    say(moved ? `🎉 ${CITY.buildings[last.target as CityKind].stages![last.level - 1]}! ${moved} דיירים חדשים נכנסו` : last.target === 'land' ? `🎉 ${targetName('land', last.level)}: שכונה חדשה נפתחה!` : last.level === 1 ? `🎉 ${CITY.buildings[last.target].name}: הבנייה הסתיימה!` : `🎉 ${CITY.buildings[last.target].name}: רמה ${last.level}!`);
    if (last.target === 'land') {
      const d = district(last.level);
      map.current?.focusTile(d.cx * 7 + 2.5, d.cy * 7 + 2.5, 0.9);
    } else {
      const at = spotOf(last.target);
      if (at) setFreshId(at.id);
      if (last.target === FINALE && last.level === 1) window.setTimeout(() => setCelebrate(true), 1200);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city]);
  const sites = useMemo(() => {
    const out = new Map<string, number>();
    for (const p of wallet.layout) {
      const j = isCityKind(p.itemId) && city?.jobs.find((x) => x.target === p.itemId && x.level === 1);
      if (j) out.set(p.id, Math.min(2, Math.floor(((city!.now - j.start) / Math.max(1, j.end - j.start)) * 3)));
    }
    return out;
  }, [wallet.layout, city]);
  const busy = useMemo(() => new Set(wallet.layout.filter((p) => city?.jobs.some((j) => j.target === p.itemId)).map((p) => p.id)), [wallet.layout, city]);
  const landJob = city?.jobs.find((j) => j.target === 'land');
  const clearing = landJob ? Math.min(1, Math.round(((city!.now - landJob.start) / Math.max(1, landJob.end - landJob.start)) * 5) / 5) : 0;
  /** Where a waiting family sends her: the home that can go up or grow soonest. */
  const homeToBuild: CityKind = useMemo(() => {
    const homes = CITY_KINDS.filter((k) => CITY.buildings[k].people);
    if (!city) return homes[0]!;
    const next = homes.map((k) => ({ k, no: rules.obstacles(city, k, wallet.stars), p: rules.priceOf(k, rules.levelOf(city, k) + 1) })).filter((x) => x.p);
    return (next.sort((a, b) => Number(a.no.includes('hall')) - Number(b.no.includes('hall')) || a.no.length - b.no.length || a.p!.stars - b.p!.stars)[0]?.k ?? homes[0]!) as CityKind;
  }, [city, wallet.stars]);
  const canBuild = !!city && rules.obstacles(city, rules.nextGoal(city), wallet.stars).length === 0;
  const selected = wallet.layout.find((p) => p.id === selectedId);
  const selectedItem = selected ? itemById(selected.itemId) : undefined;

  const names = useMemo(() => [...wallet.open].map((d) => ({ district: d, name: districtName(d) })), [wallet.open]);
  const opening = city?.jobs.some((j) => j.target === 'land') ?? false;
  const locks = useMemo(() => visible.filter((d) => !wallet.open.has(d)).map((d) => ({ district: d, label: lockLabel(d, hall, opening) })), [visible, wallet.open, hall, opening]);

  /** The city as it was before the last change, while the note about it is up. */
  const [back, setBack] = useState<Layout | null>(null);
  const sayTimer = useRef(0);
  const say = (text: string, before: Layout | null = null) => {
    setToast(text);
    setBack(before);
    window.clearTimeout(sayTimer.current);
    // Long enough to notice the way back.
    sayTimer.current = window.setTimeout(() => (setToast(null), setBack(null)), before ? 5000 : 2200);
  };

  // Arriving from the shop with a fresh build: fly to it and select it.
  useEffect(() => {
    if (!freshId || !wallet.ready) return;
    const p = wallet.layout.find((x) => x.id === freshId);
    if (p && !designing) {
      map.current?.focusTile(p.c, p.r, 1.2);
      if (!isCityKind(p.itemId)) setSelectedId(p.id);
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
  // The regulars, each by the first of their buildings she has built.
  const quests = useQuests();
  const menuCtx: MenuContext = {
    owned: wallet.owned,
    hall,
    requests: wallet.requests.length,
    requestsReady: ready,
    questsReady: quests.ready,
    stored: wallet.stored.length,
    lit,
    complete,
  };
  const openEntry = (item: MenuItem) => {
    setMenu(null);
    if (item.to) return navigate(item.to);
    if (item.id === 'requests') setRequestsOpen(true);
    else if (item.id === 'storage') setStoreOpen(true);
    else if (item.id === 'design') setDesignOpen(true);
    else if (item.id === 'photo') void snap();
    else if (item.id === 'lights') setLit((v) => !v);
  };
  const [npcOpen, setNpcOpen] = useState<NpcId | null>(null);
  // From the home screen: straight to the building it spoke of.
  useEffect(() => {
    const go = params.get('build');
    if (!go) return;
    if (go === 'land' || isCityKind(go)) setCard(go);
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);
  /** Which round-button menu is open: building and design, or the city's places. */
  const [menu, setMenu] = useState<MenuKind | null>(null);
  /** Out for a walk: the mayor first, then the regulars, who turn up as the town fills. */
  const cast = useMemo<readonly CastMember[]>(
    () => [
      { id: 'me', name: settings.name.trim() || 'ראש העיר', look: lookOf(avatar, true), here: true, tag: `👑 ${settings.name.trim() || 'ראש העיר'}`, cheer, lines: MAYOR_LINES },
      ...NPC_ORDER.map((id, i) => {
        const hot = quests.board.some((s) => s.quest.npc === id && s.done && !s.claimed);
        return { id, name: NPCS[id].name, look: lookOf(NPC_LOOKS[id]), here: hot || pop >= i * 5, badge: hot ? '!' : NPCS[id].emoji, hot, lines: NPCS[id].hello };
      }),
    ],
    [avatar, cheer, settings.name, quests.board, pop],
  );
  const meet = (id: string) => {
    setSelectedId(null);
    if (id === 'me') setMeOpen(true);
    else setNpcOpen(id as NpcId);
  };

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
    if (mode.kind === 'raise') {
      const ok = wallet.canPlaceAt(mode.target, tile.c, tile.r);
      if (!ok) return say('אי אפשר לבנות כאן');
      setMode({ ...mode, c: tile.c, r: tile.r });
      setGhost({ itemId: mode.target, c: tile.c, r: tile.r, ok });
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
      const before = wallet.layout;
      if (wallet.move(mode.id, tile.c, tile.r)) {
        cancelMode();
        say('הבניין הוזז', before);
      }
      else say('אי אפשר להזיז לכאן');
      return;
    }
    const k = districtAt(tile.c, tile.r);
    if (!hitId && k !== null && k === wallet.nextLand && !wallet.open.has(k)) {
      setCard('land');
      return;
    }
    if (hitId) setMenu(null);
    const hit = hitId ? wallet.layout.find((p) => p.id === hitId) : undefined;
    if (hit && isCityKind(hit.itemId)) {
      // What waits there is collected first; an empty hand opens the building.
      const kind = hit.itemId;
      const haul = city && rules.haulOf(city, kind, cityNow());
      setSelectedId(null);
      if (haul && haul.amount >= 1 && rules.waiting(city, kind, cityNow()) >= rules.capacityOf(city, kind) * WORTH) void gather(kind);
      else setSelectedId(hit.id);
      return;
    }
    setSelectedId(hitId);
  };

  const onDrag = (id: string, tile: { c: number; r: number }, phase: 'start' | 'move' | 'end') => {
    const p = wallet.layout.find((x) => x.id === id);
    if (!p) return;
    if (phase === 'end') {
      const moved = tile.c !== p.c || tile.r !== p.r;
      const before = wallet.layout;
      if (moved) {
        if (wallet.move(id, tile.c, tile.r)) say('הבניין הוזז', before);
        else say('אי אפשר להזיז לכאן');
      }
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
    say(placed ? `${placed} דברים הוצבו לפי אזורים ✨` : 'אין מקום פנוי. אפשר לפתוח שכונה חדשה');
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
            nextLandPrice: rules.priceOf('land', wallet.nextLand)?.stars ?? null,
            streak: day.streak,
            dailyLeft: day.dailyLeft,
            birthday: bday,
            name: settings.name.trim(),
          } satisfies ChatterContext
        }
        layout={wallet.layout}
        levels={wallet.levels}
        cast={cast}
        onPerson={meet}
        sites={sites}
        busy={busy}
        cleared={clearing}
        hall={hall}
        waiting={people.waiting}
        onWaiting={() => setCard(homeToBuild)}
        housed={people.housed}
        overlay={mode.kind === 'view' ? <CityMarks layout={wallet.layout} floats={floats} hide={draggingId} onCollect={(k) => void gather(k)} /> : null}
        asking={asking}
        editing={mode.kind !== 'view'}
        open={wallet.open}
        visible={visible}
        locks={locks}
        names={names}
        selectedId={mode.kind === 'move' ? mode.id : selectedId}
        ghost={ghost}
        draggingId={draggingId}
        lit={lit}
        freshId={freshId}
        onTap={onTap}
        onDrag={onDrag}
      />

      <header className="chud">
        <div className="chud__who">
          <button className="chud__hall" onClick={() => setCard('hall')} aria-label={`בית העירייה, רמה ${hall}`}>
            <PixelSign id="hall" size={30} />
            <b>{hall}</b>
          </button>
          <div className="city-hud__title">
            <h1>
              <button className="city-hud__name" onClick={() => setNaming(cityName === DEFAULT_NAME ? '' : cityName)} aria-label={`${cityName}, לשנות את השם`}>
                {cityName}
                <IconPencil size={13} />
              </button>
            </h1>
            <p>
              {pop === 0 ? 'עוד אין תושבים' : countOf(pop, 'תושב אחד', 'תושבים')}
              {people.waiting > 0 && ` · ${people.waiting} מחכים לבית`}
            </p>
          </div>
          <Builders onOpen={setCard} />
        </div>
        <ResourceBar onStore={() => setCard('warehouse')} />
        <GoalStrip onOpen={setCard} />
        {bday && (
          <div className="bday-banner" role="status">
            🎂 יום הולדת שמח{settings.name.trim() ? `, ${settings.name.trim()}` : ''}! כל העיירה חוגגת
          </div>
        )}
      </header>

      {/* Two big doors at the thumbs, build and play; the rest small between them. */}
      <nav className="city-dock" aria-label="פעולות בעיר">
        <button className="cbig is-build" onClick={() => setWorksOpen(true)}>
          <span aria-hidden="true">🔨</span>
          בנייה
          {canBuild && <i aria-label="אפשר לבנות עכשיו">!</i>}
        </button>
        <div className="city-dock__bar">
          {DOCK.map((d) => {
            const badge = dockBadge(d.kind, menuCtx);
            return (
              <button key={d.kind} className={`city-dock__btn ${menu === d.kind ? 'is-on' : ''}`} onClick={() => setMenu((m) => (m === d.kind ? null : d.kind))} aria-expanded={menu === d.kind} aria-haspopup="menu" aria-label={MENU_TITLE[d.kind]}>
                <span aria-hidden="true">{d.emoji}</span>
                {badge > 0 && <i aria-label={`${badge} מחכים`}>{badge}</i>}
              </button>
            );
          })}
          <button className="city-dock__btn city-dock__view" onClick={() => map.current?.overview()} aria-label="מבט על כל העיר">
            <IconExpand size={18} />
          </button>
          <button className="city-dock__btn" onClick={tour.start} aria-label="הסבר">
            ?
          </button>
        </div>
        <button className="cbig is-play" onClick={() => navigate('/games')}>
          <span aria-hidden="true">⭐</span>
          לשחק
        </button>
      </nav>

      {menu && (
        <>
          <button className="city-menu__scrim" aria-label="סגירה" onClick={() => setMenu(null)} />
          <div className="places city-menu" role="menu" aria-label={MENU_TITLE[menu]}>
            <p className="city-menu__title">{MENU_TITLE[menu]}</p>
            {menuItems(menu, menuCtx).map((item) => (
              <button key={item.id} role="menuitem" className="places__item" onClick={() => openEntry(item)}>
                <span className="places__emoji" aria-hidden="true">
                  {item.emoji}
                </span>
                <span className="places__text">
                  <b>{item.name}</b>
                  {item.blurb && <small>{item.blurb}</small>}
                </span>
                {(item.badge ?? 0) > 0 && <i className="places__badge">{item.badge}</i>}
              </button>
            ))}
            {menuActions(menu, menuCtx).length > 0 && (
              <div className="city-menu__actions">
                {menuActions(menu, menuCtx).map((item) => (
                  <button key={item.id} role="menuitem" onClick={() => openEntry(item)}>
                    <span aria-hidden="true">{item.emoji}</span> {item.name}
                  </button>
                ))}
              </div>
            )}
            {MENU_HINT[menu] && <p className="places__hint">{gx(MENU_HINT[menu]!)}</p>}
          </div>
        </>
      )}

      {toast && (
        <div className="city-toast" role="status">
          {toast}
          {back && (
            <button
              onClick={() => {
                wallet.restoreLayout(back);
                say('הוחזר למקום');
              }}
            >
              ביטול
            </button>
          )}
        </div>
      )}

      {mode.kind !== 'view' && (
        <div className="city-banner">
          <span>
            {mode.kind === 'paint'
              ? (() => {
                  const left = wallet.stored.filter((p) => p.itemId === mode.itemId).length;
                  const name = itemById(mode.itemId)?.name;
                  return left ? `נגיעה במשבצת מניחה ${name} מהארגז (נשארו ${left}), נגיעה נוספת מרימה` : `נגיעה במשבצת מניחה ${name} (${itemById(mode.itemId)?.price} ★), נגיעה נוספת מרימה`;
                })()
              : mode.kind === 'place'
                ? `לגעת במשבצת כדי להציב: ${itemById(mode.itemId)?.name}`
                : mode.kind === 'raise'
                  ? `${CITY.buildings[mode.target].name}: נגיעה במשבצת מזיזה`
                : 'לגעת במשבצת או לגרור את הבניין'}
          </span>
          {mode.kind === 'paint' && (
            <span className="city-banner__kinds" role="radiogroup" aria-label="מה מניחים">
              {['wall', 'path', 'grass', 'wildflowers'].map((id) => (
                <button key={id} role="radio" aria-checked={mode.itemId === id} className={mode.itemId === id ? 'is-on' : ''} onClick={() => setMode({ kind: 'paint', itemId: id })}>
                  <IsoThumb id={id} size={30} />
                </button>
              ))}
            </span>
          )}
          {mode.kind === 'raise' && (
            <button className="city-banner__go" onClick={() => void raise()} disabled={raising}>
              {raising ? 'רגע…' : 'לבנות כאן'}
            </button>
          )}
          <button onClick={cancelMode}>{mode.kind === 'paint' ? 'סיום' : 'ביטול'}</button>
        </div>
      )}

      {selected && isCityKind(selected.itemId) && mode.kind === 'view' && (
        <WorkBar
          kind={selected.itemId}
          onOpen={() => setCard(selected.itemId as CityKind)}
          onCollect={() => void gather(selected.itemId as CityKind)}
          onMove={() => setMode({ kind: 'move', id: selected.id })}
          onFlip={() => wallet.flip(selected.id)}
        />
      )}

      {selected && selectedItem && !isCityKind(selected.itemId) && mode.kind === 'view' && (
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
                const before = wallet.layout;
                wallet.store(selected.id);
                setSelectedId(null);
                say(`${selectedItem.name} בארגז`, before);
              }}
            >
              לארגז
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

      <Sheet open={card !== null} onClose={() => setCard(null)} label={card ? targetName(card, wallet.nextLand) : 'מבנה'}>
        {card && (
          <CityCard
            key={card}
            target={card}
            onClose={() => {
              setCard(null);
              setSelectedId(null);
            }}
            onOpen={setCard}
            onPlace={choosePlace}
            onSay={say}
            onCollect={(k) => {
              setCard(null);
              const at = spotOf(k);
              if (at) map.current?.focusTile(at.c, at.r, 1);
              void gather(k);
            }}
            onMove={
              card !== 'land' && spotOf(card)
                ? () => {
                    const at = spotOf(card)!;
                    setCard(null);
                    map.current?.focusTile(at.c, at.r, 1);
                    setMode({ kind: 'move', id: at.id });
                  }
                : undefined
            }
          />
        )}
      </Sheet>

      <Sheet open={worksOpen} onClose={() => setWorksOpen(false)} label="מבני העיר">
        {worksOpen && (
          <WorksSheet
            onPick={(t) => {
              setWorksOpen(false);
              setCard(t);
            }}
          />
        )}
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
            <p className="build__blurb">{gx(`ראש העיר של ${cityName}. [גרה|גר] כאן, ליד הבית. אפשר לשנות [לה|לו] בגדים, שיער וכובע, או להיכנס הביתה.`)}</p>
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
                רק מהארגז ({wallet.stored.length})
              </SecondaryButton>
            </div>
          </section>

          <section className="design__card">
            <h3>לבנות מההתחלה</h3>
            <p>כל הבניינים, השבילים והפרחים חוזרים לארגז, ומציבים אותם מחדש אחד אחרי השני, איפה שרוצים. שום דבר לא נמחק והכוכבים נשארים.</p>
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

      <Sheet open={storeOpen} onClose={() => setStoreOpen(false)} label="ארגז הקישוטים">
        <div className="store-sheet">
          <h2 className="store-sheet__title">ארגז הקישוטים</h2>
          {storedGroups.length === 0 ? (
            <p className="store-sheet__empty">הארגז ריק. כל מה שקונים מוצב ישר בעיר.</p>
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
                const price = item?.price ?? 0;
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
                        {item ? item.name : 'רובע חדש'} · תודה: {REQUEST_THANKS.wood} עץ, {REQUEST_THANKS.stone} אבן
                      </small>
                    </span>
                    {done ? (
                      <PrimaryButton small onClick={() => void collect(r)}>
                        לקבל תודה
                      </PrimaryButton>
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
            <b>{wallet.stored.length ? `נשארו בארגז ${wallet.stored.length}` : 'הכול מוצב ✨'}</b>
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
      {(bday || party) && <Confetti />}
      <TabBar />
      <Tour open={tour.open} steps={tour.first ? FIRST.city : WORLD_TOUR} onClose={tour.close} finish={tour.first ? undefined : { label: 'למדריך המלא', onClick: () => navigate('/guide') }} />
    </div>
  );
}

/** The dock's three doors, in reading order. */
const DOCK: readonly { kind: MenuKind; emoji: string }[] = [
  { kind: 'tasks', emoji: '📋' },
  { kind: 'build', emoji: '🛍️' },
  { kind: 'places', emoji: '🏡' },
];
