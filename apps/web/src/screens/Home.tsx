import { bondOf, COINS_PER_STAR, DAILY_BONUS, groupOf, HEAT_ICON, heatLevel, krazykAt, TOUR_STEP } from '@krazy/economy';
import { localDay, type AnyGameModule } from '@krazy/game-sdk';
import type { SavedGame } from '@krazy/storage';
import { formatClock, IconPlay } from '@krazy/ui';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBuddy } from '../arcade/Buddy';
import { KrazykPic } from '../arcade/KrazykPic';
import { Opening } from '../arcade/Opening';
import { useAvatar } from '../app/avatar';
import { freshSeed } from '../worker/client';
import { randomSeed } from '@krazy/game-sdk';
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
import { HeatCard } from '../components/HeatCard';
import { LeagueCard } from '../components/League';
import { Purse } from '../components/Purse';
import { TabBar } from '../components/TabBar';
import { calledBack, ringing, useOnline } from '../online/account';
import { duelPath } from '../online/duel';
import { Face } from '../online/faces';
import { playPath } from '../session/challenge';
import { wasWon } from '../session/stages';
import { AvatarArt } from '../world/AvatarArt';
import { howFar, PrizePic, usePass } from './Trail';
import '../styles/home.css';

/** Offered until four games were really played. */
const START = ['crossword', 'zip', 'travle', 'wordle'];

/**
 * One stack on one screen: the player in the middle, under them the way to the next prize, and one
 * big button that always knows what comes next. Everything else has its own place in the tabs.
 */
export function Home() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const avatar = useAvatar(), buddy = useBuddy();
  const bond = bondOf(wallet.purchases, buddy ? `${buddy.series}:${buddy.i}` : '');
  const level = heatLevel(wallet.heat.total);
  const today = useToday();
  const games = useMemo(() => dailyGames(dateOf(today)), [today]);
  const [dayLevel] = useDailyLevel();
  const [picks, setPicks] = useState<Record<string, DailyPick>>({});
  const [recent, setRecent] = useState<readonly SavedGame[]>([]);
  const { social } = useOnline();
  const call = social?.duels.find((d) => ringing(d) || calledBack(d));
  const { birthday } = useSettings();
  const pass = usePass();
  const [hot, setHot] = useState(false);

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
  const half = recent.find((g) => !g.solved && g.elapsedMs > 3_000);
  // The game that waits half way has its own button, so the big one is always about another.
  const next = games.find((g) => !saved(g)?.solved && g.meta.id !== half?.gameId);
  const lately = [...recent.map((g) => g.gameId), ...START].find((id) => id !== half?.gameId)!;

  /** One tap, and a game is on: today's next one, and after them a new board of the last game played. */
  const act: { line: string; id: string; go(): void } = next
      ? { line: `${next.meta.name} של היום · ${DIFFICULTY_LABEL[picks[next.meta.id]?.difficulty ?? dayLevel]}`, id: next.meta.id, go: () => void dailyPick(next.meta.id, dateOf(today), dayLevel).then((p) => navigate(p.path)) }
      : { line: `${registry.get(lately).meta.name} · ${DIFFICULTY_LABEL[dayLevel]}`, id: lately, go: () => void freshSeed(lately, dayLevel).catch(() => randomSeed(lately)).then((seed) => navigate(playPath(lately, seed, dayLevel))) };

  // One place for news, and only the most urgent of it.
  const banner: ReactNode = wallet.drops.length ? (
    <DropChip className="hx__banner is-hot" />
  ) : isBirthday(birthday) ? (
    <Banner icon="🎂" title="יום הולדת שמח!" line="שלוש משיכות חינם מחכות במנוף" onOpen={() => navigate('/arcade')} />
  ) : null;

  return (
    <div className="hx">
      <header className="hx__top">
        <button className="hx__me" onClick={() => setHot(true)} aria-haspopup="dialog" aria-label={`כרטיס החריפות. רמה ${level.level}, ${level.title}`}>
          <i style={{ '--p': level.to === null ? 1 : (wallet.heat.total - level.from) / (level.to - level.from) } as React.CSSProperties} />
          <Face avatar={avatar} />
          <b>
            {HEAT_ICON}
            {level.level}
          </b>
        </button>
        <img className="hx__logo" src={`${import.meta.env.BASE_URL}brand/logo.webp?v=4`} alt="Krazy" width={900} height={417} decoding="async" />
        <Purse />
      </header>

      <section className="hx__stage">
        <button className="hx__hero" onClick={() => navigate('/me')}>
          <svg viewBox="-40 -88 80 94" aria-hidden="true">
            <AvatarArt a={avatar} wave />
          </svg>
          {buddy && (
            <span className="hx__pal" style={{ '--big': 1 + bond.rank * 0.09 } as React.CSSProperties}>
              <KrazykPic machine={buddy.series} i={buddy.i} how={buddy.how} size={76} className="is-bob" mute />
              {bond.now && <em className="bond-mark">{bond.now.icon}</em>}
            </span>
          )}
          <small>
            👗 מלתחה{buddy && <span className="sr-only"> עם {krazykAt(buddy.series, buddy.i).name}</span>}
          </small>
        </button>
        <nav className="hx__doors" aria-label="עוד">
          <button onClick={() => navigate('/settings')}>
            <span aria-hidden="true">⚙️</span>
            הגדרות
          </button>
          <button onClick={() => navigate('/guide')}>
            <span aria-hidden="true">📖</span>
            הסברים
          </button>
          <button onClick={() => navigate('/profile')}>
            <span aria-hidden="true">👤</span>
            פרופיל
          </button>
        </nav>
        {/* Only a friend who waits right now: free pulls are marked on the arcade's own tab. */}
        {call && (
          <button className="hx__chip is-friend" onClick={() => navigate(ringing(call) ? '/together' : duelPath(call))}>
            <span aria-hidden="true">⚔️</span>
            <span>
              <bdi>{call.rival.name}</bdi> מחכה לך
            </span>
          </button>
        )}
      </section>

      {/* One line for all that is on the way: the next prize, and how many games it takes. */}
      <button className={`hx__heat ${pass.waits ? 'is-hot' : ''}`} onClick={() => navigate('/trail')}>
        <span className="hx__prize">{pass.waits || (pass.choice && pass.prize.kind !== 'krazyk') ? <i aria-hidden="true">🎁</i> : <PrizePic p={pass.prize} size={30} />}</span>
        <span>
          <b>{pass.waits ? (pass.waits === 1 ? 'פרס מחכה לך!' : `${pass.waits} פרסים מחכים לך!`) : `${howFar(pass)} לפרס הבא`}</b>
          <i className="hx__bar">
            <i style={{ transform: `scaleX(${1 - pass.left / TOUR_STEP})` }} />
          </i>
          <small>
            היום: {pass.today.group.name}
            {pass.today.done[1] && ' ✓'} · מחר: {groupOf(localDay(new Date(new Date().setHours(36, 0, 0, 0)))).name}
          </small>
        </span>
        <em>
          קרייזי
          <br />
          פס ‹
        </em>
      </button>

      <div className="hx__go">
        <button className="hx__play" onClick={act.go}>
          <GameIcon id={act.id} size={half ? 44 : 52} />
          <span>
            <b>משחק מהיר</b>
            <small>{act.line}</small>
          </span>
          {!half && <IconPlay size={30} />}
        </button>
        {half && (
          <button className="hx__half" onClick={() => navigate(playPath(half.gameId, half.seed, half.difficulty as never))} aria-label={`להמשיך את ${registry.get(half.gameId).meta.name}, ${formatClock(half.elapsedMs)}`}>
            <GameIcon id={half.gameId} size={30} />
            <b>להמשיך</b>
            <small>{registry.get(half.gameId).meta.name}</small>
          </button>
        )}
      </div>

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

      <LeagueCard />

      {isBirthday(birthday) && <Confetti pieces={28} balloons={3} />}
      <HeatCard open={hot} onClose={() => setHot(false)} />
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
