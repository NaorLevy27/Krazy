import { achievementStars, heatLevel, type AchievementStatus, HEAT_ICON, wardrobe, CITY, DAILY_BONUS } from '@krazy/economy';
import { localDay, type AnyGameModule } from '@krazy/game-sdk';
import { streak, type SavedGame } from '@krazy/storage';
import { loadAchievements, nextAchievement } from '../app/achievements';
import { CurrencyIndicator, formatClock, Heart, IconCheck, IconPlay, IsoThumb, PrimaryButton, IconGear } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { dailyGames } from '../app/daily';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL, hebrewDate } from '../app/labels';
import { dailyPick, useDailyLevel, type DailyPick } from '../app/dailyLevel';
import { greeting } from '../app/personal';
import { gx, isBirthday, useSettings } from '../app/settings';
import { useOnline } from '../online/account';
import { useAvatar } from '../app/avatar';
import { AvatarArt } from '../world/AvatarArt';
import { grantBirthday } from '../app/birthday';
import { Packs } from '../components/Packs';
import { CityTeaser } from '../world/CityTeaser';
import { plus } from '../world/cityText';
import { HeatBar } from '../components/Heat';
import { Confetti } from '../components/Confetti';
import { Tour } from '../components/Tour';
import { HelpButton } from '../components/HelpButton';
import { FIRST, HOME_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { store } from '../app/store';
import { useWallet } from '../app/wallet';
import { Sheet } from '../components/Sheet';
import { VersionChip } from '../components/VersionChip';
import { TabBar } from '../components/TabBar';
import { playPath } from '../session/challenge';
import { wasWon } from '../session/stages';
import { dateOf, useToday } from '../app/useToday';
import { GameIcon } from '../components/GameIcon';

type DailyStatus = { kind: 'new' } | { kind: 'lost' } | { kind: 'playing'; ms: number } | { kind: 'solved'; ms: number };

function statusOf(saved: SavedGame | undefined): DailyStatus {
  if (!saved) return { kind: 'new' };
  if (saved.solved && !wasWon(saved)) return { kind: 'lost' };
  return saved.solved ? { kind: 'solved', ms: saved.elapsedMs } : { kind: 'playing', ms: saved.elapsedMs };
}


/**
 * One screen, never scrolled, with two clear doors: play (the game left half way, or the day's
 * next one) and compete. Below them, the dailies and what the city is building.
 */
export function Home() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const level = heatLevel(wallet.heat.total);
  const today = useToday();
  const games = useMemo(() => dailyGames(dateOf(today)), [today]);
  const [dayLevel] = useDailyLevel();
  const [picks, setPicks] = useState<Record<string, DailyPick>>({});
  const openDaily = (g: AnyGameModule) => void dailyPick(g.meta.id, dateOf(today), dayLevel).then((p) => navigate(p.path));
  const [unfinished, setUnfinished] = useState<SavedGame | null>(null);
  const here = useOnline().social?.friends.find((f) => f.online);
  const settings = useSettings();
  const name = settings.name.trim();
  const bday = isBirthday(settings.birthday);
  const avatar = useAvatar();
  // Said once as she comes in; the bubble fades by itself.
  // Short on a day the wheel's present stands beside it, so it is never squeezed.
  // The greeting is said by her own character, in its speech bubble beside the card.
  const hello = bday ? `🎂 יום הולדת שמח${name ? `, ${name}` : ''}!` : wallet.freeSpin ? `היי${name ? `, ${name}` : ''} 👋` : name ? `${greeting()}, ${name}! 👋` : `${greeting()} 👋`;
  const [gift, setGift] = useState(false);
  const [packs, setPacks] = useState(false);
  useEffect(() => {
    if (!bday) return;
    void grantBirthday().then((g) => g && setGift(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bday]);
  const tour = useTour('home', true);

  useEffect(() => {
    let alive = true;
    void Promise.all(games.map(async (g) => [g.meta.id, await dailyPick(g.meta.id, dateOf(today), dayLevel)] as const)).then(
      (entries) => alive && setPicks(Object.fromEntries(entries)),
    );
    void store.recentGames(10).then((recent) => {
      if (!alive) return;
      // The game she left half way, if it was touched at all.
      setUnfinished(recent.find((g) => !g.solved && g.elapsedMs > 3000 && registry.has(g.gameId)) ?? null);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, dayLevel]);

  const days = streak(wallet.results);
  const playedToday = wallet.results.some((r) => r.result.solved && localDay(new Date(r.finishedAt)) === today);
  const [goal, setGoal] = useState<AchievementStatus | null>(null);
  useEffect(() => {
    let alive = true;
    void loadAchievements().then((all) => alive && setGoal(nextAchievement(all)));
    return () => {
      alive = false;
    };
  }, [wallet.results]);

  const status = (g: AnyGameModule): DailyStatus => statusOf(picks[g.meta.id]?.saved);
  const solved = games.filter((g) => status(g).kind === 'solved').length;
  const next = games.find((g) => status(g).kind !== 'solved' && status(g).kind !== 'lost');
  const resume = unfinished ? registry.get(unfinished.gameId) : null;

  return (
    <div className="hm">
      <header className="hm__top">
        <span className="hm__corner">
          <button className="icon-btn" onClick={() => navigate('/settings')} aria-label="הגדרות">
            <IconGear size={20} />
          </button>
          <HelpButton onClick={tour.start} />
        </span>
        <img className="hm__logo" src={`${import.meta.env.BASE_URL}brand/logo.webp?v=4`} alt="Krazy" width={900} height={417} decoding="async" />
        <span className="hm__purse">
          <button className="home__wallet hm__wallet" onClick={() => navigate('/world')} aria-label={`${wallet.stars} כוכבים, לעולם שלי`}>
            <CurrencyIndicator amount={wallet.stars} />
          </button>
          <button className="heat-chip" onClick={() => navigate('/profile')} aria-label={`${wallet.heat.total} חריפות, רמה ${level.level}: ${level.title}. לפרופיל`}>
            <span>
              <b>{level.level}</b> {HEAT_ICON}
            </span>
            <HeatBar total={wallet.heat.total} />
          </button>
        </span>
      </header>

      {/* The main game: what she left half way, else the next daily. */}
      <section className="hm__hero">
        <div className="hm__lift">
        <div className="hm__chips">
          <VersionChip />
          <button className="hm__gift" onClick={() => setPacks(true)} aria-label="חבילות הפתעה לדמות">
            👗
          </button>
          {wallet.freeSpin && (
            <button className="hm__gift" onClick={() => navigate('/wheel')} aria-label="סיבוב יומי במתנה">
              🎁
            </button>
          )}
        </div>
        <button className="hm__perch" onClick={() => navigate('/profile')} aria-label="הפרופיל שלי">
          <svg viewBox="-36 -80 72 86" aria-hidden="true">
            <AvatarArt a={avatar} wave sit />
          </svg>
        </button>
        <p className="hm__hi" aria-live="polite">
          {hello}
        </p>
        {resume && unfinished ? (
          <HeroCard
            eyebrow="להמשיך מאיפה שעצרת"
            title={resume.meta.name}
            meta={`${DIFFICULTY_LABEL[unfinished.difficulty as keyof typeof DIFFICULTY_LABEL] ?? ''} · ${formatClock(unfinished.elapsedMs)}`}
            action={`להמשיך`}
            id={resume.meta.id}
            onPlay={() => navigate(playPath(unfinished.gameId, unfinished.seed, unfinished.difficulty as never))}
          />
        ) : next ? (
          <HeroCard
            eyebrow="המשחק הראשי של היום"
            title={next.meta.name}
            meta={`${DIFFICULTY_LABEL[picks[next.meta.id]?.difficulty ?? dayLevel]} · כ-${next.meta.minutes} דק׳`}
            action={status(next).kind === 'playing' ? `להמשיך · ${formatClock((status(next) as { ms: number }).ms)}` : 'לשחק'}
            id={next.meta.id}
            onPlay={() => openDaily(next)}
          />
        ) : (
          <div className="hm__card hm__card--done">
            <div>
              <p className="hm__eyebrow">{solved === games.length ? 'כל הפאזלים של היום נפתרו' : `${solved} מתוך ${games.length} נפתרו היום`}</p>
              <h2 className="hm__title">{solved === games.length ? 'כל הכבוד' : 'סיימת להיום'}</h2>
              <p className="hm__meta">{solved === games.length ? `${DAILY_BONUS} כוכבים בונוס נוספו. מחר יש עוד` : 'מחר יש שלושה חדשים, והשלבים תמיד פתוחים'}</p>
            </div>
            <Heart size={46} color="var(--dusty-rose)" filled />
          </div>
        )}
        </div>
      </section>

      <button className="hm__versus" onClick={() => navigate('/games/battle')}>
        <span aria-hidden="true">⚔️</span>
        <span>
          <b>קרב נגד חברים</b>
          <small>{here ? `🟢 ${here.name} באפליקציה עכשיו` : 'מול חבר או חברה, באותו רגע'}</small>
        </span>
        <i aria-hidden="true">‹</i>
      </button>

      <section className="hm__daily" aria-label="משחקים יומיים">
        <div className="hm__daily-head">
          <h2>
            האתגר היומי <small>{solved}/{games.length} · על כולם {plus(DAILY_BONUS)} ★</small>
          </h2>
          <button onClick={() => navigate('/daily')} aria-label="לכל המשחקים של היום">
            הכול ←
          </button>
        </div>
        <div className="hm__daily-list">
          {games.map((g) => {
            const st = status(g);
            return (
              <button key={g.meta.id} className={`hm__daily-item ${st.kind === 'solved' ? 'is-done' : ''}`} onClick={() => openDaily(g)}>
                <GameIcon id={g.meta.id} size={36} />
                <span className="hm__daily-name">{g.meta.name}</span>
                <span className="hm__daily-status">{st.kind === 'solved' ? <IconCheck size={14} /> : st.kind === 'playing' ? formatClock(st.ms) : st.kind === 'lost' ? 'הפעם לא' : 'חדש'}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Two small reasons to come back: the days in a row, and the achievement that is nearly there. */}
      <section className="hm__road" aria-label="ההתקדמות שלך">
        <button onClick={() => navigate('/profile')}>
          <span aria-hidden="true">📅</span>
          <span>
            <b>{days ? (days === 1 ? 'יום ברצף' : `${days} ימים ברצף`) : 'רצף ימים'}</b>
            <small>{playedToday ? 'היום כבר נספר' : days ? 'לשחק גם היום' : 'מתחיל היום'}</small>
          </span>
        </button>
        {goal && (
          <button onClick={() => navigate('/achievements')} aria-label={`ההישג הבא: ${gx(goal.achievement.description)}, ${goal.value} מתוך ${goal.achievement.goal}`}>
            <span aria-hidden="true">{goal.achievement.icon}</span>
            <span>
              <b>{gx(goal.achievement.description)}</b>
              <span className="hm__goal">
                <i>
                  <i style={{ width: `${(goal.value / goal.achievement.goal) * 100}%` }} />
                </i>
                <small>
                  {goal.value}/{goal.achievement.goal} · {plus(achievementStars(goal.achievement.id))} ★
                </small>
              </span>
            </span>
          </button>
        )}
      </section>

      <CityTeaser />

      {bday && <Confetti pieces={28} balloons={3} />}
      <Sheet open={packs} onClose={() => setPacks(false)} label="חבילות הפתעה">
        {packs && (
          <>
            <h2 className="store-sheet__title">חבילות הפתעה</h2>
            <Packs avatar={avatar} owned={wardrobe(wallet.purchases)} />
          </>
        )}
      </Sheet>
      <Sheet open={gift} onClose={() => setGift(false)} label="מתנת יום הולדת">
        <div className="bday-gift">
          <span className="bday-gift__cake" aria-hidden="true">
            🎂
          </span>
          <h2>יום הולדת שמח{name ? `, ${name}` : ''}!</h2>
          <p>כל העיירה התכוננה להיום. בינתיים, מתנה קטנה מכולם:</p>
          <b className="bday-gift__stars" dir="rtl">{plus(CITY.gifts.birthday.wood)} עץ · {plus(CITY.gifts.birthday.stone)} אבן</b>
          <PrimaryButton
            block
            onClick={() => {
              setGift(false);
              navigate('/world');
            }}
          >
            לעיירה, לחגוג
          </PrimaryButton>
        </div>
      </Sheet>
      <TabBar />
      <Tour open={tour.open && !gift} steps={tour.first ? FIRST.home : HOME_TOUR} onClose={tour.close} finish={tour.first ? undefined : { label: 'למדריך המלא', onClick: () => navigate('/guide') }} />
    </div>
  );
}

function HeroCard(props: { eyebrow: string; title: string; meta: string; action: string; id: string; onPlay(): void }) {
  return (
    <div className="hm__card">
      <div className="hm__card-body">
        <p className="hm__eyebrow">{props.eyebrow}</p>
        <h2 className="hm__title">{props.title}</h2>
        <p className="hm__meta">{props.meta}</p>
        <PrimaryButton onClick={props.onPlay} className="hm__play">
          <IconPlay size={18} />
          {props.action}
        </PrimaryButton>
      </div>
      <div className="hm__art"><GameIcon id={props.id} size={104} /></div>
    </div>
  );
}
