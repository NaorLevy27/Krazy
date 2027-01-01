import { firstDolls } from '../arcade/Dolls';
import { DollPic } from '../arcade/DollPic';
import { useMyRoom } from '../app/room';
import { HEAT_ICON, heatLevel } from '@krazy/economy';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { HomePal } from '../arcade/HomePal';
import { Opening } from '../arcade/Opening';
import { useAvatar } from '../app/avatar';
import { dailyGames } from '../app/daily';
import { dailyPick, useDailyLevel, type DailyPick } from '../app/dailyLevel';
import { useMode } from '../app/modes';
import { pickQuick, quickLine, startQuick, type Quick } from '../app/quick';
import { useRecords } from '../app/records';
import { isBirthday, useSettings } from '../app/settings';
import { dateOf, useToday } from '../app/useToday';
import { useWallet } from '../app/wallet';
import { Confetti } from '../components/Confetti';
import { GameIcon } from '../components/GameIcon';
import { ModeDrawer, useModeLine } from '../components/Modes';
import { MuteButton } from '../components/Music';
import { Purse } from '../components/Purse';
import { TabBar } from '../components/TabBar';
import { Tray } from '../components/Tray';
import { Face } from '../online/faces';
import { wasWon } from '../session/stages';
import { AvatarArt } from '../world/AvatarArt';
import '../styles/modes.css';
import '../styles/home.css';

/** The big one starts the mode that is set, and is always the same size in the same place. Beside it, the mode: a tap changes it. */
function PlayRow({ quick, onQuick }: { quick: Quick; onQuick(): void }) {
  // Whoever comes back here to choose finds the choice open.
  const navigate = useNavigate(), [params, setParams] = useSearchParams(), [open, setOpen] = useState(() => params.has('play')), mode = useMode(), line = useModeLine();
  const close = () => (setOpen(false), params.has('play') && setParams({}, { replace: true }));
  const says = mode.id === 'quick' ? quickLine(quick) : line(mode);
  return (
    <div className="hx__row">
      <div className="hx__go">
        <button className="hx__play" data-point onClick={() => (mode.id === 'quick' ? onQuick() : navigate(mode.to))} aria-label={`שחק: ${mode.name}. ${says}`}>
          <b>שחק</b>
          <small>{says}</small>
        </button>
      </div>
      <button className={`hx__mode mode is-${mode.id}`} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`המצב: ${mode.name}. להחלפה`}>
        <i aria-hidden="true">{mode.icon}</i>
        <b>{mode.name}</b>
        <em>⇄ החלפה</em>
      </button>
      <ModeDrawer open={open} onClose={close} />
    </div>
  );
}

/**
 * Seven things and no more: who I am and how hot, the coins with the shop, the player with whoever
 * comes along, the button that plays with the mode beside it, the day's games with the streak in
 * them, and a tray of what waits right now. They are always in the same places; all the rest is in the tabs.
 */
export function Home() {
  const wallet = useWallet();
  const avatar = useAvatar();
  const level = heatLevel(wallet.heat.total);
  const { birthday, name } = useSettings(), navigate = useNavigate();
  const [level_] = useDailyLevel(), records = useRecords(), quick = useMemo(() => pickQuick(records, level_), [records, level_]), going = useRef(false);
  const play = () => {
    if (going.current) return;
    going.current = true;
    void startQuick(quick).then((to) => navigate(to));
  };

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
        <HomeDolls />
        <div className="hx__hero">
          <svg viewBox="-40 -88 80 94" aria-hidden="true">
            <AvatarArt a={avatar} wave />
          </svg>
          <HomePal />
        </div>
      </section>

      <Tray onPlay={play} />
      <PlayRow quick={quick} onQuick={play} />
      <Day />

      {isBirthday(birthday) && <Confetti pieces={28} balloons={3} />}
      <Opening />
      <TabBar />
    </div>
  );
}

/** The dolls put first on the shelf. A tap opens all of them. */
function HomeDolls() {
  const { dolls, look } = useMyRoom(), navigate = useNavigate();
  const shown = firstDolls(dolls, look.order);
  if (!shown.length) return null;
  return (
    <button className="hx__dolls" onClick={() => navigate('/arcade/mine?dolls')} aria-label={`מדף הפסלים: ${dolls.length}`}>
      {shown.map((d) => (
        <DollPic key={d.id} d={d} size={36} />
      ))}
    </button>
  );
}

/** The day's three and the days in a row: any of them is a tap away, in any order. */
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
    <div className="hx__day">
      <button className="hx__day-all" onClick={() => navigate('/daily')} aria-label={`האתגר היומי, ${done} מתוך ${games.length}. ${streak}`}>
        <b>{done === games.length ? 'היומי הושלם ✓' : `היומי · ${done}/${games.length}`}</b>
        <small>{streak}</small>
      </button>
      {games.map((g) => (
        <button key={g.meta.id} className={`hx__pick ${won(g.meta.id) ? 'is-done' : ''}`} onClick={() => navigate(picks[g.meta.id]?.path ?? '/daily')} aria-label={`${g.meta.name}, ${won(g.meta.id) ? 'נפתר היום' : 'לשחק עכשיו'}`}>
          <GameIcon id={g.meta.id} size={30} />
          <span>{g.meta.name}</span>
          {won(g.meta.id) && <em>✓</em>}
        </button>
      ))}
    </div>
  );
}
