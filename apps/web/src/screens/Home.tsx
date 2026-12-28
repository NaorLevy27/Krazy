import { DAILY_BONUS } from '@krazy/economy';
import { dailySeed, type AnyGameModule, type GameCategory } from '@krazy/game-sdk';
import type { SavedGame } from '@krazy/storage';
import { CategoryIllustration, CurrencyIndicator, formatClock, Heart, IconCheck, IconPlay, IsoThumb, PrimaryButton, IconGear } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { dailyGames } from '../app/daily';
import { registry } from '../app/games';
import { CATEGORY_LABEL, DAILY_DIFFICULTY, DIFFICULTY_LABEL, hebrewDate } from '../app/labels';
import { greeting } from '../app/personal';
import { gx, isBirthday, useSettings } from '../app/settings';
import { useAvatar } from '../app/avatar';
import { AvatarArt } from '../world/AvatarArt';
import { BIRTHDAY_STARS, grantBirthday } from '../app/birthday';
import { Confetti } from '../components/Confetti';
import { Tour } from '../components/Tour';
import { HelpButton } from '../components/HelpButton';
import { HOME_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { store } from '../app/store';
import { useWallet } from '../app/wallet';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { playPath } from '../session/challenge';
import { wasWon } from '../session/stages';
import { dateOf, useToday } from '../app/useToday';
import { GameIcon } from '../components/GameIcon';

type DailyStatus = { kind: 'new' } | { kind: 'lost' } | { kind: 'playing'; ms: number } | { kind: 'solved'; ms: number };

const CATEGORIES: GameCategory[] = ['challenges', 'logic', 'spatial', 'words', 'numbers', 'geography', 'memory'];

function statusOf(saved: SavedGame | undefined): DailyStatus {
  if (!saved) return { kind: 'new' };
  if (saved.solved && !wasWon(saved)) return { kind: 'lost' };
  return saved.solved ? { kind: 'solved', ms: saved.elapsedMs } : { kind: 'playing', ms: saved.elapsedMs };
}


/**
 * One screen, never scrolled: the main game (or the one she left half way), the day's
 * dailies, and three doors: more games, achievements, categories.
 */
export function Home() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const today = useToday();
  const games = useMemo(() => dailyGames(dateOf(today)), [today]);
  const seedOf = (g: AnyGameModule) => dailySeed(g.meta.id, DAILY_DIFFICULTY, dateOf(today));
  const dailyPath = (g: AnyGameModule) => playPath(g.meta.id, seedOf(g), DAILY_DIFFICULTY);
  const [statuses, setStatuses] = useState<Record<string, DailyStatus>>({});
  const [unfinished, setUnfinished] = useState<SavedGame | null>(null);
  const [catsOpen, setCatsOpen] = useState(false);
  const settings = useSettings();
  const name = settings.name.trim();
  const bday = isBirthday(settings.birthday);
  const avatar = useAvatar();
  // Said once as she comes in; the bubble fades by itself.
  // The greeting is said by her own character, in its speech bubble beside the card.
  const hello = bday ? `🎂 יום הולדת שמח${name ? `, ${name}` : ''}!` : name ? `${greeting()}, ${name}! 👋` : `${greeting()} 👋`;
  const [gift, setGift] = useState(false);
  useEffect(() => {
    if (!bday) return;
    void grantBirthday().then((n) => {
      if (!n) return;
      void wallet.refresh();
      setGift(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bday]);
  const tour = useTour('home', true);

  useEffect(() => {
    let alive = true;
    void Promise.all(games.map(async (g) => [g.meta.id, statusOf(await store.loadGame(seedOf(g)))] as const)).then(
      (entries) => alive && setStatuses(Object.fromEntries(entries)),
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
  }, [games]);

  const status = (g: AnyGameModule) => statuses[g.meta.id] ?? { kind: 'new' as const };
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
        <button className="home__wallet hm__wallet" onClick={() => navigate('/world')} aria-label={`${wallet.stars} כוכבים, לעולם שלי`}>
          <CurrencyIndicator amount={wallet.stars} />
        </button>
      </header>

      {/* The main game: what she left half way, else the next daily. */}
      <section className="hm__hero">
        <div className="hm__lift">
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
            meta={`${DIFFICULTY_LABEL[DAILY_DIFFICULTY]} · כ-${next.meta.minutes} דק׳`}
            action={status(next).kind === 'playing' ? `להמשיך · ${formatClock((status(next) as { ms: number }).ms)}` : 'לשחק'}
            id={next.meta.id}
            onPlay={() => navigate(dailyPath(next))}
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

      <section className="hm__daily" aria-label="משחקים יומיים">
        <div className="hm__daily-head">
          <h2>
            האתגר היומי <small>{solved}/{games.length} · בונוס {DAILY_BONUS} ★</small>
          </h2>
          <button onClick={() => navigate('/daily')}>לכל המשחקים של היום ←</button>
        </div>
        <div className="hm__daily-list">
          {games.map((g) => {
            const st = status(g);
            return (
              <button key={g.meta.id} className={`hm__daily-item ${st.kind === 'solved' ? 'is-done' : ''}`} onClick={() => navigate(dailyPath(g))}>
                <GameIcon id={g.meta.id} size={36} />
                <span className="hm__daily-name">{g.meta.name}</span>
                <span className="hm__daily-status">{st.kind === 'solved' ? <IconCheck size={14} /> : st.kind === 'playing' ? formatClock(st.ms) : st.kind === 'lost' ? 'הפעם לא' : 'חדש'}</span>
              </button>
            );
          })}
        </div>
      </section>

      {wallet.journey.active && (() => {
        const j = wallet.journey;
        const p = j.active!;
        return (
          <button className={`hm__proj ${j.ready ? 'is-ready' : ''}`} onClick={() => navigate('/world?project=1')} aria-label={`הפרויקט בעיר: ${p.title}, ${j.invested} מתוך ${p.cost} כוכבים`}>
            <span className="hm__proj-art" aria-hidden="true">
              {p.build.kind === 'item' ? <IsoThumb id={p.build.itemId as never} size={52} /> : '🗺️'}
            </span>
            <span className="hm__proj-body">
              <small>
                בונים בעיר · פרק {j.chapterNo}, פרויקט {j.step}/{j.steps}
              </small>
              <b>{p.title}</b>
              <span className="hm__proj-bar">
                <span style={{ width: `${Math.round(j.share * 100)}%` }} />
              </span>
            </span>
            <span className="hm__proj-go">{j.ready ? 'לחנוך ✂️' : `${j.invested}/${p.cost} ★`}</span>
          </button>
        );
      })()}

      <nav className="hm__doors" aria-label="עוד">
        <button onClick={() => navigate('/games')}>
          <span aria-hidden="true">🎲</span>
          עוד משחקים
        </button>
        <button onClick={() => navigate('/achievements')}>
          <span aria-hidden="true">🏆</span>
          הישגים
        </button>
        <button onClick={() => setCatsOpen(true)}>
          <span aria-hidden="true">🗂️</span>
          קטגוריות
        </button>
        <button onClick={() => navigate('/wheel')} className={wallet.freeSpin ? 'is-fresh' : ''}>
          <span aria-hidden="true">🎁</span>
          סיבוב יומי
        </button>
      </nav>

      <Sheet open={catsOpen} onClose={() => setCatsOpen(false)} label="קטגוריות">
        <div className="hm__cats">
          <h2 className="store-sheet__title">קטגוריות</h2>
          <div className="hm__cats-grid">
            {CATEGORIES.map((c) => {
              const count = registry.byCategory(c).length;
              return (
                <button key={c} className="hm__cat" disabled={count === 0} onClick={() => navigate(`/games?cat=${c}`)}>
                  <CategoryIllustration category={c} size={34} />
                  <span className="hm__cat-name">{CATEGORY_LABEL[c]}</span>
                  <span className="hm__cat-count">{count === 0 ? 'בקרוב' : count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </Sheet>

      {bday && <Confetti pieces={28} balloons={3} />}
      <Sheet open={gift} onClose={() => setGift(false)} label="מתנת יום הולדת">
        <div className="bday-gift">
          <span className="bday-gift__cake" aria-hidden="true">
            🎂
          </span>
          <h2>יום הולדת שמח{name ? `, ${name}` : ''}!</h2>
          <p>כל העיירה התכוננה להיום. בינתיים, מתנה קטנה מכולם:</p>
          <b className="bday-gift__stars" dir="ltr">+{BIRTHDAY_STARS} ★</b>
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
      <Tour open={tour.open && !gift} steps={HOME_TOUR} onClose={tour.close} finish={{ label: 'למדריך המלא', onClick: () => navigate('/guide') }} />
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
