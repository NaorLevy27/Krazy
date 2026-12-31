import { HEAT_ICON, heatLevel, TOUR_STEP } from '@krazy/economy';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { HomePal } from '../arcade/HomePal';
import { Opening } from '../arcade/Opening';
import { useAvatar } from '../app/avatar';
import { dailyGames } from '../app/daily';
import { dailyPick, useDailyLevel, type DailyPick } from '../app/dailyLevel';
import { useMode } from '../app/modes';
import { useInstallOffer, useLine } from '../app/net';
import { isBirthday, useSettings } from '../app/settings';
import { dateOf, useToday } from '../app/useToday';
import { useWallet } from '../app/wallet';
import { Confetti } from '../components/Confetti';
import { DropChip } from '../components/Drop';
import { GameIcon } from '../components/GameIcon';
import { ModeSheet } from '../components/Modes';
import { MuteButton } from '../components/Music';
import { InstallSheet } from '../components/Net';
import { Purse } from '../components/Purse';
import { TabBar } from '../components/TabBar';
import { UpdateChip, useUpdateNews } from '../components/UpdatePrompt';
import { calledBack, ringing, useOnline } from '../online/account';
import { duelPath } from '../online/duel';
import { usePartyNews } from '../online/party';
import { Face } from '../online/faces';
import { wasWon } from '../session/stages';
import { AvatarArt } from '../world/AvatarArt';
import { howFar, usePass } from './Trail';
import '../styles/home.css';

/** How long a press is before it opens the modes. */
const LONG = 450;
/** The one big button: a tap plays the last mode, a long press offers the others, as the play tab does. */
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
      <button className="hx__play" data-point onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} onClick={() => !held.current && navigate(mode.to)} aria-label={`שחק: ${mode.name}`}>
        <b>שחק</b>
        <small>
          {mode.icon} {mode.name} · {mode.time}
        </small>
      </button>
      {createPortal(<ModeSheet open={open} onClose={() => setOpen(false)} />, document.body)}
    </div>
  );
}

/**
 * Seven things and no more: who I am and how hot, the coins with the shop, the player with whoever
 * comes along, one button that plays, the day's games with the streak in them, and one line of
 * news. They are always in the same places; all the rest is in the tabs.
 */
export function Home() {
  const wallet = useWallet();
  const avatar = useAvatar();
  const level = heatLevel(wallet.heat.total);
  const { birthday, name } = useSettings();

  return (
    <div className="hx">
      <header className="hx__top">
        <span className="hx__me" aria-label={`${name.trim()} רמה ${level.level}, ${level.title}`} role="img">
          <i style={{ '--p': level.to === null ? 1 : (wallet.heat.total - level.from) / (level.to - level.from) } as React.CSSProperties} />
          <Face avatar={avatar} />
          <b>
            {HEAT_ICON} רמה {level.level}
          </b>
        </span>
        <img className="hx__logo" src={`${import.meta.env.BASE_URL}brand/logo.webp?v=4`} alt="Krazy" width={900} height={417} decoding="async" />
        <Purse />
      </header>

      <section className="hx__stage">
        <MuteButton className="hx__mute" />
        <div className="hx__hero">
          <svg viewBox="-40 -88 80 94" aria-hidden="true">
            <AvatarArt a={avatar} wave />
          </svg>
          <HomePal />
        </div>
      </section>

      <News />
      <PlayButton />
      <Day />

      {isBirthday(birthday) && <Confetti pieces={28} balloons={3} />}
      <Opening />
      <TabBar />
    </div>
  );
}

/** The day's three and the days in a row, behind one tap. */
function Day() {
  const navigate = useNavigate(), today = useToday(), { row } = useWallet();
  const games = useMemo(() => dailyGames(dateOf(today)), [today]);
  const [dayLevel] = useDailyLevel();
  const [picks, setPicks] = useState<Record<string, DailyPick>>({});
  useEffect(() => {
    let alive = true;
    void Promise.all(games.map(async (g) => [g.meta.id, await dailyPick(g.meta.id, dateOf(today), dayLevel)] as const)).then((all) => alive && setPicks(Object.fromEntries(all)));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, dayLevel]);
  const won = (id: string) => Boolean(picks[id]?.saved && wasWon(picks[id]!.saved!)), done = games.filter((g) => won(g.meta.id)).length;
  const streak = row.mend && !row.today ? 'הרצף נקטע, אפשר לתקן' : row.days > 1 ? `🔥 ${row.days} ימים ברצף` : row.days === 1 ? '🔥 יום ראשון ברצף' : 'מתחילים רצף היום';
  return (
    <button className="hx__day" onClick={() => navigate('/daily')} aria-label={`האתגר היומי, ${done} מתוך ${games.length}. ${streak}`}>
      <span>
        <b>{done === games.length ? 'היומי הושלם ✓' : `היומי · ${done}/${games.length}`}</b>
        <small>{streak}</small>
      </span>
      {games.map((g) => (
        <i key={g.meta.id} className={won(g.meta.id) ? 'is-done' : ''}>
          <GameIcon id={g.meta.id} size={34} />
          {won(g.meta.id) && <em>✓</em>}
        </i>
      ))}
    </button>
  );
}

/** One line, always in the same place: whoever waits for me first, then what waits to be taken, and usually the way to the next prize. */
function News() {
  const navigate = useNavigate(), wallet = useWallet(), pass = usePass(), line = useLine(), { birthday } = useSettings();
  const { social } = useOnline(), { open: match } = usePartyNews(), call = social?.duels.find((d) => ringing(d) || calledBack(d));
  const fresh = useUpdateNews(), offer = useInstallOffer() && wallet.results.length > 1, [how, setHow] = useState(false);
  const one = (): ReactNode => {
    if (match && line) return <Banner icon="⏱️" title="חזרה למשחק!" line="הוא עוד לא נגמר" hot onOpen={() => navigate(`/party/${match.id}`)} />;
    if (call && line) return <Banner icon="⚔️" title={<><bdi>{call.rival.name}</bdi> מחכה לך</>} line="לחיצה ונכנסים" hot onOpen={() => navigate(ringing(call) ? '/together' : duelPath(call))} />;
    if (wallet.drops.length) return <DropChip className="hx__banner is-hot" />;
    if (pass.waits) return <Banner icon="🎁" title={pass.waits === 1 ? 'פרס מחכה לך!' : `${pass.waits} פרסים מחכים לך!`} line="קרייזי פס" hot onOpen={() => navigate('/trail')} />;
    if (isBirthday(birthday)) return <Banner icon="🎂" title="יום הולדת שמח!" line="שלוש משיכות חינם מחכות במנוף" hot onOpen={() => navigate('/arcade')} />;
    if (fresh) return <UpdateChip wide />;
    if (offer || how) return <Banner icon="📲" title="Krazy על מסך הבית" line="מסך מלא, וגם בלי אינטרנט" onOpen={() => setHow(true)} />;
    return (
      <Banner icon="🎁" title={`${howFar(pass)} לפרס הבא`} line={null} onOpen={() => navigate('/trail')}>
        <i className="hx__bar">
          <i style={{ transform: `scaleX(${1 - pass.left / TOUR_STEP})` }} />
        </i>
      </Banner>
    );
  };
  return (
    <div className="hx__news">
      {one()}
      <InstallSheet open={how} onClose={() => setHow(false)} />
    </div>
  );
}

function Banner({ icon, title, line, hot, onOpen, children }: { icon: string; title: ReactNode; line: string | null; hot?: boolean; onOpen(): void; children?: ReactNode }) {
  return (
    <button className={`hx__banner ${hot ? 'is-hot' : ''}`} onClick={onOpen}>
      <span aria-hidden="true">{icon}</span>
      <span>
        <b>{title}</b>
        {line && <small>{line}</small>}
        {children}
      </span>
      <u aria-hidden="true">‹</u>
    </button>
  );
}
