import type { SavedGame } from '@krazy/storage';
import { CategoryIllustration, IconCheck, PrimaryButton } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { registry } from '../app/games';
import { store } from '../app/store';
import { playPath } from '../session/challenge';
import { DOORS, giftOpen, hourOf, isOpen, nextDoor, opensAt, OPENS_AT, timeLeft, type Door } from './plan';
import { serverNow } from './clock';
import { useClockSynced } from './useClock';
import { introLetter, messageFor } from './messages';
import { headline } from './headline';
import './countdown.css';

const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const dayMonth = (date: string) => `${Number(date.slice(8, 10))}.${Number(date.slice(5, 7))}`;
const weekday = (date: string) => DAY_NAMES[new Date(`${date}T12:00:00Z`).getUTCDay()]!;

function useNow(ms = 1000) {
  const [now, setNow] = useState(serverNow());
  const synced = useClockSynced();
  useEffect(() => setNow(serverNow()), [synced]);
  useEffect(() => {
    const t = window.setInterval(() => setNow(serverNow()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

const pad = (n: number) => String(n).padStart(2, '0');

function Clock({ to, now }: { to: number; now: number }) {
  const t = timeLeft(to, now);
  const cells: [number, string][] = [
    [t.days, 'ימים'],
    [t.hours, 'שעות'],
    [t.minutes, 'דקות'],
    [t.seconds, 'שניות'],
  ];
  return (
    <div className="cd-clock" role="timer" aria-label={`${t.days} ימים, ${t.hours} שעות ו־${t.minutes} דקות`}>
      {cells.map(([v, label]) => (
        <span key={label} className="cd-clock__cell">
          <span className="cd-clock__num">{pad(v)}</span>
          <span className="cd-clock__label">{label}</span>
        </span>
      ))}
    </div>
  );
}

/**
 * The countdown she gets before Krazy opens: a clock to her birthday, and a calendar with one
 * door a night. An open door holds a puzzle from one of the games and that night's message.
 */
export function Countdown() {
  const navigate = useNavigate();
  const { n } = useParams();
  const now = useNow();
  const [saved, setSaved] = useState<Record<string, SavedGame | undefined>>({});

  useEffect(() => {
    let alive = true;
    void Promise.all(DOORS.filter((d) => d.seed).map(async (d) => [d.seed!, await store.loadGame(d.seed!)] as const)).then(
      (rows) => alive && setSaved(Object.fromEntries(rows)),
    );
    return () => {
      alive = false;
    };
  }, []);

  const open = DOORS.filter((d) => isOpen(d, now));
  const solved = open.filter((d) => d.seed && saved[d.seed]?.solved).length;
  const next = nextDoor(now);
  const daysLeft = timeLeft(OPENS_AT, now).days;
  const picked = useMemo(() => DOORS.find((d) => String(d.n) === n), [n]);
  // Arriving from the night's link: Naor's message first, full screen; the door's card after.
  const [readDoor, setReadDoor] = useState<number | undefined>(undefined);
  // The opening letter, once: the first time she opens the countdown.
  const intro = introLetter();
  const [introSeen, setIntroSeen] = useState(() => {
    try {
      return localStorage.getItem(INTRO_KEY) === '1';
    } catch {
      return false;
    }
  });
  const closeIntro = () => {
    try {
      localStorage.setItem(INTRO_KEY, '1');
    } catch {
      /* private mode: it shows again next time, no harm */
    }
    setIntroSeen(true);
  };
  const showIntro = !!intro && !introSeen;
  const pickedOpen = picked && isOpen(picked, now) && picked.game !== undefined;

  return (
    <div className="page cd">
      <header className="cd__head">
        <p className="cd__kicker">26.12</p>
        <h1 className="cd__title">{headline(daysLeft, now)}</h1>
        <Clock to={OPENS_AT} now={now} />
        <div className="cd__progress" aria-label={`נפתחו ${open.length} מתוך ${DOORS.length} חלונות`}>
          <span className="cd__bar" style={{ ['--fill' as string]: `${(open.length / DOORS.length) * 100}%` }}>
            <span className="cd__bar-fill" />
          </span>
          <span className="cd__count">
            {open.length}/{DOORS.length}
            {solved > 0 && <> · {solved} פתורים</>}
          </span>
        </div>
      </header>

      <ol className="cd-grid">
        {DOORS.map((d) => (
          <DoorTile key={d.n} door={d} now={now} done={!!(d.seed && saved[d.seed]?.solved)} isNext={next?.n === d.n} onOpen={() => navigate(`/c/${d.n}`)} />
        ))}
        <li className="cd-gift-cell">
          {/* At midnight the gift opens: a reload brings Krazy in, from its welcome. */}
          <button
            className={`cd-gift ${giftOpen(now) ? 'is-open' : ''}`}
            disabled={!giftOpen(now)}
            onClick={openGift}
          >
            <span className="cd-gift__icon" aria-hidden="true">
              🎁
            </span>
            <span className="cd-gift__date">26.12</span>
            <span className="cd-gift__text">{giftOpen(now) ? 'לפתוח!' : 'החלון הגדול'}</span>
          </button>
        </li>
      </ol>

      {next && (
        <p className="cd__next">
          החלון הבא נפתח ב{weekday(next.date)} ב־{hourOf(next)}:00
        </p>
      )}

      {showIntro && <Letter kicker="💌" text={intro!} action={picked ? 'הלאה' : 'לחלונות'} onRead={closeIntro} />}

      {!showIntro && picked && pickedOpen && messageFor(picked.date) && readDoor !== picked.n && (
        <Letter
          kicker={`חלון ${picked.n} · ${dayMonth(picked.date)}`}
          text={messageFor(picked.date)!}
          action="לאתגר של היום"
          onRead={() => setReadDoor(picked.n)}
        />
      )}

      {!showIntro && picked && (!pickedOpen || !messageFor(picked.date) || readDoor === picked.n) && (
        <div className="cd-sheet" role="dialog" aria-modal="true" aria-label={`חלון ${picked.n}`}>
          <button className="cd-sheet__scrim" aria-label="סגירה" onClick={() => navigate('/c')} />
          <div className="cd-sheet__card">
            {pickedOpen ? <DoorCard door={picked} done={!!(picked.seed && saved[picked.seed]?.solved)} /> : <LockedCard door={picked} now={now} />}
            <button className="cd-sheet__close" onClick={() => navigate('/c')}>
              סגירה
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Krazy itself. On the countdown site the gift is a link there; inside Krazy, a reload. */
export const KRAZY_URL = 'https://naorlevy27.github.io/Krazy/';

function openGift() {
  if (import.meta.env.VITE_COUNTDOWN_ONLY === '1') {
    window.location.href = KRAZY_URL;
    return;
  }
  window.location.hash = '#/';
  window.location.reload();
}

function DoorTile({ door, now, done, isNext, onOpen }: { door: Door; now: number; done: boolean; isNext: boolean; onOpen: () => void }) {
  const game = door.game && registry.has(door.game) ? registry.get(door.game) : undefined;
  const open = isOpen(door, now) && !!game;
  const state = done ? 'is-done' : open ? 'is-open' : isNext ? 'is-next' : 'is-locked';
  return (
    <li>
      <button className={`cd-door ${state}`} onClick={onOpen} aria-label={`חלון ${door.n}, ${dayMonth(door.date)}${open ? `, ${game?.meta.name ?? ''}` : ', נעול'}`}>
        <span className="cd-door__n">{door.n}</span>
        {open && game ? (
          <span className="cd-door__art" aria-hidden="true">
            <CategoryIllustration category={game.meta.category} size={30} />
          </span>
        ) : (
          <span className="cd-door__lock" aria-hidden="true">
            {isNext ? '✨' : '🔒'}
          </span>
        )}
        <span className="cd-door__date">{dayMonth(door.date)}</span>
        {done && (
          <span className="cd-door__done" aria-hidden="true">
            <IconCheck size={12} />
          </span>
        )}
      </button>
    </li>
  );
}

const INTRO_KEY = 'krazy.countdown.intro';

/** A message from Naor on its own screen: the opening letter, or a night's message before its challenge. */
function Letter({ kicker, text, action, onRead }: { kicker: string; text: string; action: string; onRead: () => void }) {
  return (
    <div className="cd-letter" role="dialog" aria-modal="true" aria-label="הודעה">
      <div className="cd-letter__paper">
        <p className="cd-letter__kicker">{kicker}</p>
        <p className="cd-letter__text">{text}</p>
      </div>
      <div className="cd-letter__actions">
        <PrimaryButton block onClick={onRead}>
          {action}
        </PrimaryButton>
      </div>
    </div>
  );
}

function DoorCard({ door, done }: { door: Door; done: boolean }) {
  const navigate = useNavigate();
  const game = registry.get(door.game!);
  return (
    <>
      <p className="cd-sheet__kicker">
        חלון {door.n} · {dayMonth(door.date)}
      </p>
      <div className="cd-sheet__game">
        <CategoryIllustration category={game.meta.category} size={44} />
        <div>
          <h2 className="cd-sheet__name">{game.meta.name}</h2>
          <p className="cd-sheet__tag">{game.meta.tagline}</p>
        </div>
      </div>
      <PrimaryButton block onClick={() => navigate(playPath(door.game!, door.seed!, door.d!))}>
        {done ? 'לשחק שוב' : 'לשחק'}
      </PrimaryButton>
    </>
  );
}

function LockedCard({ door, now }: { door: Door; now: number }) {
  const t = timeLeft(opensAt(door), now);
  return (
    <>
      <p className="cd-sheet__kicker">
        חלון {door.n} · {dayMonth(door.date)}
      </p>
      <p className="cd-sheet__locked">🔒</p>
      <p className="cd-sheet__tag">
        {t.days > 0 ? `נפתח בעוד ${t.days === 1 ? 'יום' : `${t.days} ימים`}` : `נפתח בעוד ${t.hours > 0 ? `${t.hours} שעות ו־` : ''}${t.minutes} דקות`}, ב־{hourOf(door)}:00. בינתיים אין הצצות 🙂
      </p>
    </>
  );
}
