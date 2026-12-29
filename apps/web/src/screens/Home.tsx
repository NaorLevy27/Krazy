import { COINS_PER_STAR, DAILY_BONUS, HEAT_ICON, heatLevel, krazykAt, levelStars, seasonAt, themeAt, weekNo } from '@krazy/economy';
import type { AnyGameModule } from '@krazy/game-sdk';
import type { SavedGame } from '@krazy/storage';
import { formatClock, IconPlay } from '@krazy/ui';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBuddy } from '../arcade/Buddy';
import { KrazykPic } from '../arcade/KrazykPic';
import { Opening } from '../arcade/Opening';
import { useAvatar } from '../app/avatar';
import { dailyGames } from '../app/daily';
import { dailyPick, useDailyLevel, type DailyPick } from '../app/dailyLevel';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { isBirthday, useSettings } from '../app/settings';
import { store } from '../app/store';
import { dateOf, useToday } from '../app/useToday';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { Confetti } from '../components/Confetti';
import { Days } from '../components/Days';
import { DropChip } from '../components/Drop';
import { GameIcon } from '../components/GameIcon';
import { HeatBar, heatNumber } from '../components/Heat';
import { Purse } from '../components/Purse';
import { TabBar } from '../components/TabBar';
import { calledBack, ringing, useOnline } from '../online/account';
import { duelPath } from '../online/duel';
import { Face } from '../online/faces';
import { playPath } from '../session/challenge';
import { wasWon } from '../session/stages';
import { AvatarArt } from '../world/AvatarArt';
import { useTrailLine } from './Trail';
import '../styles/home.css';

/** Offered until four games were really played. */
const START = ['crossword', 'zip', 'travle', 'wordle'];
const SEASON: Readonly<Record<string, string>> = { winter: 'החורף', carnival: 'הקרנבל', spring: 'האביב', summer: 'הקיץ' };

/**
 * One stack on one screen: the player in the middle, under them the way to the next prize, and one
 * big button that always knows what comes next. Everything else has its own place in the tabs.
 */
export function Home() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const avatar = useAvatar(), buddy = useBuddy();
  const level = heatLevel(wallet.heat.total);
  const today = useToday();
  const games = useMemo(() => dailyGames(dateOf(today)), [today]);
  const [dayLevel] = useDailyLevel();
  const [picks, setPicks] = useState<Record<string, DailyPick>>({});
  const [recent, setRecent] = useState<readonly SavedGame[]>([]);
  const { social } = useOnline();
  const call = social?.duels.find((d) => ringing(d) || calledBack(d));
  const { birthday } = useSettings();
  const trail = useTrailLine();

  useEffect(() => {
    let alive = true;
    void Promise.all(games.map(async (g) => [g.meta.id, await dailyPick(g.meta.id, dateOf(today), dayLevel)] as const)).then((all) => alive && setPicks(Object.fromEntries(all)));
    void store.recentGames(40).then((all) => alive && setRecent(all.filter((g) => registry.has(g.gameId))));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, dayLevel]);

  const saved = (g: AnyGameModule) => picks[g.meta.id]?.saved;
  const won = (g: AnyGameModule) => Boolean(saved(g) && wasWon(saved(g)!));
  const done = games.filter(won).length;
  const next = games.find((g) => !saved(g)?.solved);
  const half = recent.find((g) => !g.solved && g.elapsedMs > 3_000);
  const lately = [...new Set([...recent.map((g) => g.gameId), ...START])].slice(0, 4);

  /** The one thing to do now. */
  const act: { word: string; line: string; id: string; go(): void } = half
    ? { word: 'המשך', line: `${registry.get(half.gameId).meta.name} · ${formatClock(half.elapsedMs)}`, id: half.gameId, go: () => navigate(playPath(half.gameId, half.seed, half.difficulty as never)) }
    : next
      ? { word: 'שחקו', line: `${next.meta.name} של היום · ${DIFFICULTY_LABEL[picks[next.meta.id]?.difficulty ?? dayLevel]}`, id: next.meta.id, go: () => void dailyPick(next.meta.id, dateOf(today), dayLevel).then((p) => navigate(p.path)) }
      : { word: 'שחקו', line: `${registry.get(lately[0]!).meta.name}, לשלב הבא`, id: lately[0]!, go: () => navigate(`/stages/${lately[0]!}`) };

  const now = Date.now(), season = seasonAt(now), theme = themeAt(now);
  // One place for news, and only the most urgent of it.
  const banner: ReactNode = wallet.drops.length ? (
    <DropChip className="hx__banner is-hot" />
  ) : trail.to ? (
    <Banner hot icon="🎁" title={trail.month ? 'עברת תחנה בשביל!' : 'פרסים בעונה!'} line="מחכים לך" onOpen={() => navigate(trail.to!)} />
  ) : isBirthday(birthday) ? (
    <Banner icon="🎂" title="יום הולדת שמח!" line="שלוש משיכות חינם מחכות במנוף" onOpen={() => navigate('/arcade')} />
  ) : season.daysLeft <= 7 || weekNo(now) % 2 ? (
    <Banner icon="🎪" title={`עונת ${SEASON[season.id]}`} line={`אורחים במנוף, עוד ${season.daysLeft} ימים`} onOpen={() => navigate('/arcade')} />
  ) : (
    <Banner icon={theme.icon} title={`שבוע ${theme.name} בחנות`} line="חבילה שיש רק השבוע" onOpen={() => navigate('/shop')} />
  );

  return (
    <div className="hx">
      <header className="hx__top">
        <button className="hx__me" onClick={() => navigate('/profile')} aria-label={`אני. רמה ${level.level}, ${level.title}`}>
          <i style={{ '--p': level.to === null ? 1 : (wallet.heat.total - level.from) / (level.to - level.from) } as React.CSSProperties} />
          <Face avatar={avatar} />
          <b>{level.level}</b>
        </button>
        <img className="hx__logo" src={`${import.meta.env.BASE_URL}brand/logo.webp?v=4`} alt="Krazy" width={900} height={417} decoding="async" />
        <Purse />
      </header>

      <section className="hx__stage">
        <button className="hx__hero" onClick={() => navigate('/me')}>
          <svg viewBox="-40 -88 80 94" aria-hidden="true">
            <AvatarArt a={avatar} wave />
          </svg>
          {buddy && <KrazykPic machine={buddy.series} i={buddy.i} size={76} className="is-bob" mute />}
          <small>
            👗 מלתחה{buddy && <span className="sr-only"> עם {krazykAt(buddy.series, buddy.i).name}</span>}
          </small>
        </button>
        {/* Two at most, and only for something that waits. */}
        {call && (
          <button className="hx__chip is-friend" onClick={() => navigate(ringing(call) ? '/together' : duelPath(call))}>
            <span aria-hidden="true">⚔️</span>
            <span>
              <bdi>{call.rival.name}</bdi> מחכה לך
            </span>
          </button>
        )}
        {wallet.freePulls > 0 && (
          <button className="hx__chip is-pull" onClick={() => navigate('/arcade/claw')}>
            <span aria-hidden="true">🕹️</span>
            <span>{wallet.freePulls > 1 ? `${wallet.freePulls} משיכות חינם` : 'משיכה חינם'}</span>
          </button>
        )}
      </section>

      <button className="hx__heat" onClick={() => navigate('/trail')} aria-label={`השביל. רמה ${level.level}${level.to === null ? '' : `, עוד ${level.to - wallet.heat.total} חריפות לפרס הבא`}`}>
        <span>
          <b>רמה {level.level}</b> · {level.title}
        </span>
        <span>
          {level.to === null ? 'הגעת לפסגה' : (
            <>
              עוד {heatNumber(level.to - wallet.heat.total)} {HEAT_ICON} ל־
              <Coins n={levelStars(level.level + 1) * COINS_PER_STAR} sign="+" size={14} />
            </>
          )}
        </span>
        <HeatBar total={wallet.heat.total} />
        <em>לשביל ‹</em>
      </button>

      <button className="hx__play" onClick={act.go}>
        <GameIcon id={act.id} size={52} />
        <span>
          <b>{act.word}</b>
          <small>{act.line}</small>
        </span>
        <IconPlay size={30} />
      </button>

      <section className="hx__day" aria-label="האתגר היומי">
        <button onClick={() => navigate('/daily')}>
          <span>
            <b>האתגר היומי</b>
            <small>{done === games.length ? 'הושלם, מחר יש חדש' : <>על שלושתם <Coins n={DAILY_BONUS * COINS_PER_STAR} sign="+" size={12} /></>}</small>
          </span>
          {games.map((g) => (
            <span key={g.meta.id} className={`hx__dot ${won(g) ? 'is-done' : ''}`} aria-label={`${g.meta.name}${won(g) ? ', נפתר' : ''}`}>
              <GameIcon id={g.meta.id} size={30} />
              {won(g) && <i>✓</i>}
            </span>
          ))}
        </button>
        <Days />
      </section>

      {banner}

      <section className="hx__last" aria-label="משחקים אחרונים">
        {lately.map((id) => (
          <button key={id} onClick={() => navigate(`/stages/${id}`)}>
            <GameIcon id={id} size={34} />
            <span>{registry.get(id).meta.name}</span>
          </button>
        ))}
      </section>

      {isBirthday(birthday) && <Confetti pieces={28} balloons={3} />}
      <Opening />
      <TabBar />
    </div>
  );
}

function Banner({ icon, title, line, hot, onOpen }: { icon: string; title: string; line: string; hot?: boolean; onOpen(): void }) {
  return (
    <button className={`hx__banner ${hot ? 'is-hot' : ''}`} onClick={onOpen}>
      <span aria-hidden="true">{icon}</span>
      <span>
        <b>{title}</b>
        <small>{line}</small>
      </span>
      <i aria-hidden="true">‹</i>
    </button>
  );
}
