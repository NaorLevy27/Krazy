import { bondOf, HEAT_ICON, heatLevel, krazykAt, TOUR_STEP } from '@krazy/economy';
import type { SavedGame } from '@krazy/storage';
import { formatClock } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useBuddy } from '../arcade/Buddy';
import { KrazykPic } from '../arcade/KrazykPic';
import { Opening } from '../arcade/Opening';
import { useAvatar } from '../app/avatar';
import { dailyGames } from '../app/daily';
import { dailyPick, useDailyLevel, type DailyPick } from '../app/dailyLevel';
import { setMode, useMode } from '../app/modes';
import { registry } from '../app/games';
import { isBirthday, useSettings } from '../app/settings';
import { store } from '../app/store';
import { dateOf, useToday } from '../app/useToday';
import { useWallet } from '../app/wallet';
import { Confetti } from '../components/Confetti';
import { Days } from '../components/Days';
import { DropChip } from '../components/Drop';
import { GameIcon } from '../components/GameIcon';
import { HeatCard } from '../components/HeatCard';
import { ModeSheet } from '../components/Modes';
import { Purse } from '../components/Purse';
import { TabBar } from '../components/TabBar';
import { UpdateChip } from '../components/UpdatePrompt';
import { calledBack, ringing, useOnline } from '../online/account';
import { duelPath } from '../online/duel';
import { usePartyNews } from '../online/party';
import { Face } from '../online/faces';
import { playPath } from '../session/challenge';
import { wasWon } from '../session/stages';
import { AvatarArt } from '../world/AvatarArt';
import { howFar, usePass } from './Trail';
import '../styles/home.css';

/** How long a press is before it opens the modes. */
const LONG = 450;
/** The one big button: a tap plays the last mode, a long press or the arrow offers the others. */
function PlayButton() {
  const navigate = useNavigate(), mode = useMode(), [open, setOpen] = useState(false);
  const press = useRef(0), held = useRef(false);
  const down = () => {
    held.current = false;
    window.clearTimeout(press.current);
    press.current = window.setTimeout(() => ((held.current = true), setOpen(true)), LONG);
  };
  const up = () => window.clearTimeout(press.current);
  useEffect(() => up, []);
  return (
    <div className={`hx__go is-${mode.id}`}>
      <button className="hx__play" onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} onClick={() => !held.current && navigate(mode.to)} aria-label={`שחק: ${mode.name}`}>
        <b>שחק</b>
        <small>
          {mode.icon} {mode.name} · {mode.time}
        </small>
      </button>
      <button className="hx__more" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="לבחור מצב אחר">
        <i aria-hidden="true">▲</i>
        מצבים
      </button>
      {createPortal(<ModeSheet open={open} onClose={() => setOpen(false)} />, document.body)}
    </div>
  );
}

/**
 * The player in the middle with whoever comes along, what they have on top, and one button that
 * plays. Everything else is a small sign at the side, or has its own place in the tabs.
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
  const [half, setHalf] = useState<SavedGame | null>(null);
  const { social } = useOnline(), { flames, open: match } = usePartyNews();
  const call = social?.duels.find((d) => ringing(d) || calledBack(d));
  const { birthday } = useSettings();
  const pass = usePass();
  const [hot, setHot] = useState(false);

  useEffect(() => {
    let alive = true;
    void Promise.all(games.map(async (g) => [g.meta.id, await dailyPick(g.meta.id, dateOf(today), dayLevel)] as const)).then((all) => alive && setPicks(Object.fromEntries(all)));
    void store.recentGames(40).then((all) => alive && setHalf(all.find((g) => registry.has(g.gameId) && !g.solved && g.elapsedMs > 3_000) ?? null));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, dayLevel]);
  const done = games.filter((g) => picks[g.meta.id]?.saved && wasWon(picks[g.meta.id]!.saved!)).length;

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
            {HEAT_ICON} רמה {level.level}
          </b>
        </button>
        <img className="hx__logo" src={`${import.meta.env.BASE_URL}brand/logo.webp?v=4`} alt="Krazy" width={900} height={417} decoding="async" />
        <span className="hx__money">
          <Purse />
          <button className="hx__flames" onClick={() => (setMode('ranked'), navigate('/find/ranked'))} aria-label={`${flames} להבות. למשחק מדורג`}>
            🔥 {flames}
          </button>
        </span>
      </header>

      <section className="hx__stage">
        <button className="hx__hero" onClick={() => navigate('/me')}>
          <svg viewBox="-40 -88 80 94" aria-hidden="true">
            <AvatarArt a={avatar} wave />
          </svg>
          {buddy && (
            <span className="hx__pal" style={{ '--big': 1 + bond.rank * 0.09 } as React.CSSProperties}>
              <KrazykPic machine={buddy.series} i={buddy.i} how={buddy.how} size={104} className="is-bob" mute />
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
        <div className="hx__side">
          <button className={done === games.length ? 'is-done' : ''} onClick={() => navigate('/daily')} aria-label={`האתגר היומי, ${done} מתוך ${games.length}`}>
            <span aria-hidden="true">📅</span>
            יומי {done === games.length ? '✓' : `${done}/${games.length}`}
          </button>
          <Days />
          <button className={pass.waits ? 'is-hot' : ''} onClick={() => navigate('/trail')} aria-label={pass.waits ? `קרייזי פס, ${pass.waits} פרסים מחכים` : `קרייזי פס, ${howFar(pass)} לפרס הבא`}>
            <span aria-hidden="true">🎁</span>
            {pass.waits ? `${pass.waits} מחכים` : 'קרייזי פס'}
            {!pass.waits && (
              <i className="hx__bar">
                <i style={{ transform: `scaleX(${1 - pass.left / TOUR_STEP})` }} />
              </i>
            )}
          </button>
          {half && (
            <button onClick={() => navigate(playPath(half.gameId, half.seed, half.difficulty as never))} aria-label={`להמשיך את ${registry.get(half.gameId).meta.name}, ${formatClock(half.elapsedMs)}`}>
              <GameIcon id={half.gameId} size={26} />
              להמשיך
            </button>
          )}
        </div>
        <div className="hx__news">
          {match && (
            <button className="hx__chip is-friend" onClick={() => navigate(`/party/${match.id}`)}>
              <span aria-hidden="true">⏱️</span>
              <span>חזרה למשחק!</span>
            </button>
          )}
          {/* Only a friend who waits right now: free pulls are marked on the arcade's own tab. */}
          {call && !match && (
            <button className="hx__chip is-friend" onClick={() => navigate(ringing(call) ? '/together' : duelPath(call))}>
              <span aria-hidden="true">⚔️</span>
              <span>
                <bdi>{call.rival.name}</bdi> מחכה לך
              </span>
            </button>
          )}
          <UpdateChip />
        </div>
      </section>

      {banner}
      <PlayButton />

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
