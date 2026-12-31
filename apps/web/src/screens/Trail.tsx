import { BANK_COINS, BANK_POINTS, BOX_HEAT, BOX_PRIZE, boxId, COINS_PER_STAR, FINISHED, groupOf, HEAT_ICON, HEAT_TITLES, heatAt, heatLevel, krazykAt, levelStars, nodeId, RARITY_LABEL, readKrazyk, shortcuts, SOLVED, STORY, TOP_LEVEL, TOUR_POINTS, TOUR_STEP, TOUR_STEPS, tourAt, tourDaysLeft, tourNode, tourEnd, tourStart, WAVES, wearById, weekOf, type Skill, type TourPrize, type WeeklyTask } from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import { IconBack } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { KrazykPic } from '../arcade/KrazykPic';
import { useAvatar } from '../app/avatar';
import { registry } from '../app/games';
import { buzz } from '../app/haptics';
import { sfx } from '../app/sound';
import { useWallet, type Gift } from '../app/wallet';
import { Coins, coinsText, IconCoin } from '../components/Coin';
import { Confetti } from '../components/Confetti';
import { HeatBar, heatNumber } from '../components/Heat';
import { GameIcon } from '../components/GameIcon';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { WalletCoins } from '../components/WalletCoins';
import { useOnline } from '../online/account';
import { AvatarArt } from '../world/AvatarArt';
import '../styles/trail.css';

const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const monthName = (tour: string) => MONTHS[Number(tour.slice(5)) - 1]!;

export function prizeName(p: TourPrize): string {
  switch (p.kind) {
    case 'wear':
      return wearById(p.id)!.name;
    case 'krazyk':
      return krazykAt(readKrazyk(p.id)!.series, readKrazyk(p.id)!.i).name;
    case 'capsule':
      return `קפסולה ${p.rarity === 'epic' ? 'אפית' : 'נדירה'}`;
    case 'coins':
      return `${coinsText(p.n)} מטבעות`;
    case 'tickets':
      return `${p.n} כרטיסים`;
    case 'dust':
      return `${p.n} אבקת צ׳ילי`;
  }
}
/** A prize as a small picture. */
export function PrizePic({ p, size = 28 }: { p: TourPrize; size?: number }) {
  const avatar = useAvatar();
  if (p.kind === 'coins') return <IconCoin size={size * 0.9} />;
  if (p.kind === 'krazyk') return <KrazykPic machine={readKrazyk(p.id)!.series} i={readKrazyk(p.id)!.i} size={size * 1.3} mute />;
  if (p.kind === 'wear')
    return (
      <svg className="pz__wear" viewBox="-42 -86 84 92" width={size * 1.4} height={size * 1.5} aria-hidden="true">
        <AvatarArt a={{ ...avatar, aura: null, extra: null, pet: null, [wearById(p.id)!.slot]: p.id }} />
      </svg>
    );
  return (
    <i className={`pz__icon ${p.kind === 'capsule' ? `is-${p.rarity}` : ''}`} style={{ fontSize: size * 0.85 }} aria-hidden="true">
      {p.kind === 'tickets' ? '🎟️' : p.kind === 'dust' ? '✨' : '🔮'}
    </i>
  );
}

const SKILL: Readonly<Record<Skill, string>> = { stars: 'לסיים משחק עם 3 כוכבים', clean: 'לפתור משחק בלי רמז', level: 'לפתור משחק ברמה מאתגרת ומעלה' };
const weeklyLine = ({ kind, times }: WeeklyTask): string =>
  ({ games: `לפתור ${times} משחקים שונים`, kinds: `לפתור משחקים מ־${times} סוגים`, stars: `לסיים ${times} משחקים עם 3 כוכבים`, days: `לשחק ב־${times} ימים שונים`, level: `לפתור ${times} משחקים ברמה מאתגרת ומעלה`, clean: `לפתור ${times} משחקים בלי רמז` })[kind];
/** In games while it is a few; once the day is full and each adds little, in points. */
export const howFar = ({ games: n, left }: { games: number; left: number }) => (n === 1 ? 'עוד משחק אחד' : n <= 4 ? `עוד ${n} משחקים` : `עוד ${left} נקודות`);

const dayMonth = (at: number) => `${new Date(at).getDate()}.${new Date(at).getMonth() + 1}`;
/** Two things apart, each a screen of its own: the month's pass, and the levels of heat. */
export const PassScreen = () => (
  <Way title="קרייזי פס">
    <Pass />
  </Way>
);
export const LevelsScreen = () => (
  <Way title="שביל הרמות">
    <Road />
  </Way>
);
function Way({ title, children }: { title: string; children: React.ReactNode }) {
  const navigate = useNavigate();
  return (
    <div className="page page--tabs trail">
      <header className="mach__top">
        <button className="icon-btn" onClick={() => navigate('/')} aria-label="חזרה">
          <IconBack />
        </button>
        <h1>{title}</h1>
        <WalletCoins />
      </header>
      {children}
      <TabBar />
    </div>
  );
}

/** What a level opens, beside its coins. */
export const STOPS: Readonly<Record<number, string>> = {
  ...Object.fromEntries(STORY.map((c, i) => [c.heat, `🗺️ פרק ${i + 1} במסע: ${c.name}`])),
  [WAVES[1]!.level]: '🕹️ אגף הניאון, ו־21 קרייזיקים מצטרפים למנוף',
  [WAVES[2]!.level]: '🕹️ אגף הזהב, ו־21 קרייזיקים מצטרפים למנוף',
};
/** The way up, level by level: the next few one by one, and further on only what is worth waiting for. */
function Road() {
  const { heat } = useWallet();
  const avatar = useAvatar();
  const l = heatLevel(heat.total);
  const here = useRef<HTMLLIElement>(null);
  useEffect(() => void here.current?.scrollIntoView({ block: 'center' }), []);
  const big = new Set([...HEAT_TITLES.map((t) => t.level), ...Object.keys(STOPS).map(Number)]);
  const levels = Array.from({ length: TOP_LEVEL }, (_, i) => i + 1).filter((n) => big.has(n) || (n >= l.level - 1 && n <= l.level + 5));
  return (
    <>
    <p className="road__how">
      {HEAT_ICON} מכל משחק שמסיימים מקבלים חריפות, ורמה קשה נותנת יותר. היא לא יורדת אף פעם, והפרס גדל עם הרמה.
    </p>
    <ol className="road">
      {levels.reverse().map((n) => {
        const title = HEAT_TITLES.find((t) => t.level === n)?.title, done = n < l.level, now = n === l.level;
        return (
          <li key={n} ref={now ? here : undefined} className={`${done ? 'is-done' : now ? 'is-here' : ''} ${big.has(n) ? 'is-big' : ''}`}>
            <span className="road__node">{done ? '✓' : n}</span>
            {now && (
              <svg className="road__me" viewBox="-36 -80 72 86" aria-hidden="true">
                <AvatarArt a={avatar} wave />
              </svg>
            )}
            <span className="road__card">
              <b>{title ? `${HEAT_ICON} ${title}` : `רמה ${n}`}</b>
              {STOPS[n] && <small>{STOPS[n]}</small>}
              {now && l.to !== null && (
                <>
                  <HeatBar total={heat.total} />
                  <small>
                    עוד {heatNumber(l.to - heat.total)} {HEAT_ICON} לרמה {n + 1}
                  </small>
                </>
              )}
              {n > l.level && !STOPS[n] && <small>עוד {heatNumber(heatAt(n) - heat.total)} {HEAT_ICON}</small>}
            </span>
            {n > 1 && <span className="road__gift">{done || now ? 'נלקח' : <Coins n={levelStars(n) * COINS_PER_STAR} sign="+" size={13} />}</span>}
          </li>
        );
      })}
    </ol>
    </>
  );
}

/** The whole month at a glance: thirty nodes, the next prize, and three small tasks for today. */
function Pass() {
  const navigate = useNavigate();
  const wallet = useWallet(), avatar = useAvatar(), { social } = useOnline();
  const now = Date.now(), id = tourAt(now), today = localDay();
  const t = useMemo(() => wallet.tour(id), [wallet.tour, id]);
  const [look, setLook] = useState<number | null>(null);
  const [gift, setGift] = useState<Gift | null>(null);
  const [week, setWeek] = useState(false);
  const over = t.step >= TOUR_STEPS, next = Math.min(TOUR_STEPS, t.step + 1);
  const choices = t.open.filter((n) => tourNode(id, n).choice.length > 1), waits = t.open.length + (t.bank.length ? 1 : 0);

  // The week's box: everyone's heat in one heap.
  const w = weekOf(now), mine = wallet.heat.events.reduce((n, e) => n + (e.at >= w.start ? e.points : 0), 0);
  const friends = (social?.friends ?? []).reduce((n, f) => n + (f.weekKey === w.key ? (f.weekHeat ?? 0) : 0), 0);
  const heap = Math.min(BOX_HEAT, mine + friends), boxGot = wallet.bonusIds.has(boxId(w.key)), boxReady = !boxGot && mine > 0 && heap >= BOX_HEAT;

  const celebrate = (g: Gift | null) => {
    if (!g) return;
    setGift(g);
    sfx.reveal(g.wear.length || g.krazyks?.length ? 'epic' : 'rare');
    buzz([20, 30, 60]);
  };
  const take = () => {
    if (choices.length) setLook(choices[0]!);
    else void wallet.takeTour(id).then(celebrate);
  };
  const pick = (step: number, option: number) => {
    setLook(null);
    void wallet.takeTour(id, { step, option }).then(celebrate);
  };
  // From a card that says a prize waits: the prize itself, at once.
  const [params, setParams] = useSearchParams(), asked = params.has('take');
  useEffect(() => {
    if (!asked || !wallet.ready) return;
    setParams({}, { replace: true });
    if (waits) take();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, wallet.ready]);
  const g = t.today.group, tomorrow = groupOf(localDay(new Date(new Date(now).setHours(36, 0, 0, 0))));
  const weekDone = t.weekly.filter((x) => x.done >= x.task.times).length;
  const node = look === null ? null : tourNode(id, look), canPick = look !== null && t.open.includes(look), got = look !== null && wallet.bonusIds.has(nodeId(id, look));

  return (
    <>
      <header className="cp__top">
        <h2>
          {monthName(id)} <span>· עוד {tourDaysLeft(now) === 1 ? 'יום אחרון' : `${tourDaysLeft(now)} ימים`} · {dayMonth(tourStart(id))} עד {dayMonth(tourEnd(id) - 1)}</span>
        </h2>
        <b dir="ltr">
          {t.step}/{TOUR_STEPS}
        </b>
        <p>
          כל משחק מקדם: {FINISHED} נקודות על סיום, ועוד {SOLVED} אם פתרת.{t.boost && <strong> השבוע האחרון: הכול שווה פי 1.5!</strong>}
        </p>
      </header>

      <ol className="cp__way" aria-label={`צומת ${t.step} מתוך ${TOUR_STEPS}`}>
        {Array.from({ length: TOUR_STEPS }, (_, i) => i + 1).map((n) => {
          const row = Math.floor((n - 1) / 6), col = row % 2 ? 5 - ((n - 1) % 6) : (n - 1) % 6;
          const x = tourNode(id, n), taken = wallet.bonusIds.has(nodeId(id, n)), open = t.open.includes(n), big = x.choice.length > 1;
          return (
            <li key={n} style={{ gridRow: row + 1, gridColumn: col + 1 }} className={`${n <= t.step ? 'is-past' : ''} ${taken ? 'is-got' : ''} ${open ? 'is-open' : ''} ${n === next && !over ? 'is-next' : ''} ${big ? 'is-big' : ''} ${n % 6 === 0 && n < TOUR_STEPS ? 'is-turn' : ''}`}>
              <button onClick={() => setLook(n)} aria-label={`צומת ${n}: ${big ? 'פרס לבחירה' : prizeName(x.choice[0]!)}${taken ? ', נלקח' : open ? ', מחכה לך' : ''}`}>
                {taken ? '✓' : n === TOUR_STEPS ? <PrizePic p={x.also!} size={26} /> : big ? <i aria-hidden="true">🎁</i> : <PrizePic p={x.choice[0]!} size={24} />}
                <small>{n}</small>
              </button>
              {n === next && !over && (
                <svg className="cp__me" viewBox="-36 -80 72 86" aria-hidden="true">
                  <AvatarArt a={avatar} />
                </svg>
              )}
            </li>
          );
        })}
      </ol>

      {waits > 0 ? (
        <button className="k-btn k-btn--primary trail__take" onClick={take}>
          {choices.length ? 'לבחור פרס' : waits === 1 ? 'לקחת את הפרס' : `לקחת ${waits} פרסים`}
        </button>
      ) : (
        <p className="cp__next">
          <span>
            {over ? <>המסלול הושלם! מכאן כל {BANK_POINTS} נקודות הן <Coins n={BANK_COINS} /></> : <>{howFar(t)} · {tourNode(id, next).choice.length > 1 ? 'פרס לבחירה' : prizeName(tourNode(id, next).choice[0]!)}</>}
          </span>
          <i>
            <i style={{ transform: `scaleX(${(TOUR_STEP - t.left) / TOUR_STEP})` }} />
          </i>
          <small dir="ltr">
            {TOUR_STEP - t.left}/{TOUR_STEP}
          </small>
        </p>
      )}

      <button className={`cp__week ${boxReady ? 'is-ready' : ''}`} onClick={() => setWeek(true)}>
        <span>
          <b>{boxReady ? '🎁 התיבה של השבוע מחכה' : `משימות: ${t.today.done.filter(Boolean).length} מתוך 3 היום`}</b>
          <small>
            {t.today.done[1] ? `מחר: יום ${tomorrow.name}` : `היום: יום ${g.name}`} · השבוע {weekDone} מתוך {t.weekly.length}
          </small>
        </span>
        <span>‹</span>
      </button>

      <Sheet open={week} onClose={() => setWeek(false)} label="משימות">
        <div className="cp__sheet">
          <section className="cp__day" aria-label="שלוש משימות להיום">
            <h2>
              היום <small>10 נקודות לכל אחת</small>
            </h2>
            <Task done={t.today.done[0]} icon="🎮" onClick={() => navigate('/games/free')}>
              לשחק משחק, איזה שרוצים
            </Task>
            <Task done={t.today.done[1]} icon="🎯" swap={t.today.swapped ? undefined : () => void wallet.swapTask('group')} onClick={() => navigate(`/games/free?open=${shortcuts(today, g)[0]}`)}>
              יום {g.name}
              {!t.today.done[1] && (
                <span className="cp__short">
                  {shortcuts(today, g).map((x) => (
                    <button key={x} onClick={() => navigate(`/games/free?open=${x}`)}>
                      <GameIcon id={x} size={20} /> {registry.get(x).meta.name}
                    </button>
                  ))}
                </span>
              )}
            </Task>
            <Task done={t.today.done[2]} icon="⭐" swap={t.today.swapped ? undefined : () => void wallet.swapTask('skill')} onClick={() => navigate('/games/free')}>
              {SKILL[t.today.skill]}, או לשחק עם חבר
            </Task>
          </section>
          <h2>
            השבוע <small>צומת שלם לכל אחת, ופתוח עד סוף החודש</small>
          </h2>
          <ul>
            {t.weekly.map(({ task, done, week: k }) => (
              <li key={`${k}${task.kind}`} className={done >= task.times ? 'is-done' : ''}>
                <span>{weeklyLine(task)}</span>
                <b dir="ltr">{done >= task.times ? '✓' : `${done}/${task.times}`}</b>
              </li>
            ))}
          </ul>
          <h2>התיבה של כולם</h2>
          <p>
            החריפות שלך ושל החברים ממלאת תיבה אחת, ומספיק משחק אחד שלך כדי לקבל: <Coins n={BOX_PRIZE.coins} /> ו־{BOX_PRIZE.tickets} 🎟️.
          </p>
          <div className="cp__heap" role="img" aria-label={`${heap} מתוך ${BOX_HEAT}`}>
            <i style={{ transform: `scaleX(${heap / BOX_HEAT})` }} />
            <b dir="ltr">
              {heatNumber(heap)}/{BOX_HEAT} {HEAT_ICON}
            </b>
          </div>
          <button className="k-btn k-btn--primary" disabled={!boxReady} onClick={() => (setWeek(false), void wallet.takeBox(w.key).then(celebrate))}>
            {boxGot ? 'נלקחה, בשבוע הבא יש חדשה' : boxReady ? 'לפתוח את התיבה' : 'עוד לא מלאה'}
          </button>
        </div>
      </Sheet>

      <Sheet open={node !== null} onClose={() => setLook(null)} label="הפרס של הצומת">
        {node && look !== null && (
          <div className="cp__sheet">
            <h2>
              צומת {look}
              {node.choice.length > 1 && !got && ': בוחרים אחד'}
            </h2>
            <div className="cp__pick">
              {node.choice.map((p, i) => (
                <button key={i} disabled={!canPick} onClick={() => pick(look, i)}>
                  <PrizePic p={p} size={46} />
                  <b>{prizeName(p)}</b>
                  {canPick && <em>לקחת</em>}
                </button>
              ))}
            </div>
            {node.also && (
              <p className="cp__also">
                <PrizePic p={node.also} size={54} />
                <span>
                  ובנוסף, בכל מקרה: <b>{prizeName(node.also)}</b>, קרייזיק {RARITY_LABEL.legendary} שיש רק כאן
                </span>
              </p>
            )}
            <p>{got ? 'את הפרס הזה כבר לקחת.' : canPick ? '' : `נפתח ב־${look * TOUR_STEP} נקודות. יש לך ${Math.min(t.points, TOUR_POINTS)}.`}</p>
          </div>
        )}
      </Sheet>
      {gift && createPortal(<Taken g={gift} onClose={() => setGift(null)} />, document.body)}
      {!gift && wallet.late && createPortal(<Taken g={wallet.late} title="מה שחיכה לך מהחודש שעבר" onClose={wallet.lateTold} />, document.body)}
    </>
  );
}

function Task({ done, icon, swap, onClick, children }: { done: boolean; icon: string; swap?: () => void; onClick(): void; children: React.ReactNode }) {
  return (
    <div className={`cp__task ${done ? 'is-done' : ''}`}>
      <span aria-hidden="true">{done ? '✓' : icon}</span>
      <div onClick={done ? undefined : onClick}>{children}</div>
      {!done && swap && (
        <button className="cp__swap" onClick={swap} aria-label="להחליף משימה, פעם אחת ביום">
          🔄
        </button>
      )}
    </div>
  );
}

export function Taken({ g, onClose, title = 'קיבלת!', next = 'יופי!' }: { g: Gift; onClose(): void; title?: string; next?: string }) {
  const avatar = useAvatar();
  return (
    <div className="reveal trail__taken is-at-open is-epic" role="dialog" aria-modal="true" aria-label="הפרסים שלך">
      <div className="reveal__glow" aria-hidden="true" />
      <Confetti pieces={24} balloons={0} />
      <div className="reveal__card">
        <p className="reveal__top">{title}</p>
        {g.wear.length > 0 && (
          <div className="trail__got">
            {g.wear.map((w) => (
              <span key={w.id} className={`is-${w.rarity}`}>
                <svg viewBox="-42 -90 84 96" aria-hidden="true">
                  <AvatarArt a={{ ...avatar, [w.slot]: w.id }} />
                </svg>
                <b>{w.name}</b>
              </span>
            ))}
          </div>
        )}
        {g.krazyks?.map((k) => {
          const { series, i } = readKrazyk(k)!;
          return (
            <span key={k} className="trail__who">
              <KrazykPic machine={series} i={i} size={130} />
              <b>{krazykAt(series, i).name}</b>
              <small>{krazykAt(series, i).line}</small>
            </span>
          );
        })}
        <p className="drop__got">
          {g.coins > 0 && <Coins n={g.coins} sign="+" size={26} />}
          {g.tickets ? <span>+{g.tickets} 🎟️</span> : null}
          {g.dust ? <span>+{g.dust} ✨</span> : null}
        </p>
        <button className="k-btn k-btn--primary" onClick={onClose}>
          {next}
        </button>
      </div>
    </div>
  );
}

/** For the home screen: what waits in the pass, and how far the next prize is. */
export function usePass() {
  const { tour, late } = useWallet();
  return useMemo(() => {
    const id = tourAt(Date.now()), t = tour(id), over = t.step >= TOUR_STEPS, n = Math.min(TOUR_STEPS, t.step + 1), node = tourNode(id, n);
    return { ...t, id, over, waits: t.open.length + (t.bank.length ? 1 : 0) + (late ? 1 : 0), prize: over ? ({ kind: 'coins', n: BANK_COINS } as TourPrize) : (node.also ?? node.choice[0]!), choice: node.choice.length > 1 };
  }, [tour, late]);
}
