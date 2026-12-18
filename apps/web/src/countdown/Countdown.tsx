import type { SavedGame } from '@krazy/storage';
import { CategoryIllustration, IconCheck, PrimaryButton } from '@krazy/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { registry } from '../app/games';
import { store } from '../app/store';
import { playPath } from '../session/challenge';
import { DOORS, giftOpen, hourOf, isOpen, nextDoor, opensAt, OPENS_AT, puzzlesOf, timeLeft, type Door, type Puzzle } from './plan';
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
    void Promise.all(DOORS.flatMap(puzzlesOf).map(async (p) => [p.seed, await store.loadGame(p.seed)] as const)).then(
      (rows) => alive && setSaved(Object.fromEntries(rows)),
    );
    return () => {
      alive = false;
    };
  }, []);

  const open = DOORS.filter((d) => isOpen(d, now));
  const isSolved = (p: Puzzle) => !!saved[p.seed]?.solved;
  // A door is done once every puzzle behind it is solved (its own, and its bonus if it has one).
  const doorDone = (d: Door) => puzzlesOf(d).length > 0 && puzzlesOf(d).every(isSolved);
  const solved = open.filter(doorDone).length;
  const next = nextDoor(now);
  const picked = useMemo(() => DOORS.find((d) => String(d.n) === n), [n]);
  // Each new letter from Naor (the opening one, then one per open door) arrives as a sealed
  // envelope: she taps it, it opens, the letter comes out. Read letters are remembered.
  const [read, setRead] = useState<ReadonlySet<string>>(loadRead);
  const markRead = (id: string) => {
    const next = new Set(read).add(id);
    saveRead(next);
    setRead(next);
  };
  const [inboxOpen, setInboxOpen] = useState(false);
  const letters = inbox(now);
  const unread = letters.filter((l) => !read.has(l.id));
  const fresh = unread[0];
  const pickedOpen = picked && isOpen(picked, now) && picked.game !== undefined;

  return (
    <div className="page cd">
      {letters.length > 0 && (
        <button className="cd-envelope" onClick={() => setInboxOpen(true)} aria-label={`ההודעות ממני, ${letters.length}`}>
          <span aria-hidden="true">💌</span>
          <span className="cd-envelope__count">{letters.length}</span>
        </button>
      )}
      {inboxOpen && <Inbox letters={letters} onClose={() => setInboxOpen(false)} />}
      <header className="cd__head">
        <p className="cd__kicker">26.12</p>
        <h1 className="cd__title">{headline(now)}</h1>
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
          <DoorTile key={d.n} door={d} now={now} done={doorDone(d)} isNext={next?.n === d.n} onOpen={() => navigate(`/c/${d.n}`)} />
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

      {fresh && (
        <NewLetter
          key={fresh.id}
          letter={fresh}
          action={
            unread.length > 1
              ? 'למכתב הבא'
              : picked && pickedOpen && fresh.id === picked.date
                ? 'לאתגר של היום'
                : picked
                  ? 'הלאה'
                  : 'לחלונות'
          }
          onRead={() => markRead(fresh.id)}
        />
      )}

      {!fresh && picked && (
        <div className="cd-sheet" role="dialog" aria-modal="true" aria-label={`חלון ${picked.n}`}>
          <button className="cd-sheet__scrim" aria-label="סגירה" onClick={() => navigate('/c')} />
          <div className="cd-sheet__card">
            {pickedOpen ? <DoorCard door={picked} isSolved={isSolved} /> : <LockedCard door={picked} now={now} />}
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
const READ_KEY = 'krazy.countdown.read';

/** The letters she has opened (ids: 'intro' and the doors' dates). */
function loadRead(): ReadonlySet<string> {
  try {
    const ids = JSON.parse(localStorage.getItem(READ_KEY) ?? '[]') as string[];
    if (localStorage.getItem(INTRO_KEY) === '1') ids.push('intro');
    return new Set(ids);
  } catch {
    return new Set();
  }
}

function saveRead(ids: ReadonlySet<string>) {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...ids]));
  } catch {
    /* private mode: the envelope shows again next time, no harm */
  }
}

interface Letter {
  readonly id: string;
  readonly date: string;
  readonly label: string;
  readonly text: string;
}

/**
 * Every message from Naor she has received so far, oldest first: the opening letter (from the
 * first door's day), then each open door's approved message.
 */
export function inbox(now: number): Letter[] {
  const first = DOORS[0]!;
  const out: Letter[] = [];
  const intro = introLetter();
  if (intro) out.push({ id: 'intro', date: first.date, label: 'ההודעה הראשונה', text: intro });
  for (const d of DOORS) {
    const text = isOpen(d, now) ? messageFor(d.date) : undefined;
    if (text) out.push({ id: d.date, date: d.date, label: `חלון ${d.n}`, text });
  }
  return out;
}

/** The envelope: all of Naor's messages, one at a time, newest first shown; swipe or tap to page. */
function Inbox({ letters, onClose }: { letters: readonly Letter[]; onClose: () => void }) {
  const [i, setI] = useState(letters.length - 1);
  const [startX, setStartX] = useState<number | undefined>(undefined);
  const go = (to: number) => setI(Math.max(0, Math.min(letters.length - 1, to)));
  const letter = letters[i]!;
  return (
    <div
      className="cd-letter cd-inbox"
      role="dialog"
      aria-modal="true"
      aria-label="ההודעות ממני"
      onPointerDown={(e) => setStartX(e.clientX)}
      onPointerUp={(e) => {
        if (startX === undefined) return;
        const dx = e.clientX - startX;
        // Right to left reading: a swipe to the right brings the next (newer) letter.
        if (dx > 50) go(i + 1);
        else if (dx < -50) go(i - 1);
        setStartX(undefined);
      }}
    >
      <div className="cd-letter__paper" key={i}>
        <p className="cd-letter__kicker">
          {letter.label} · {weekday(letter.date)} {dayMonth(letter.date)}
        </p>
        <p className="cd-letter__text">{letter.text}</p>
      </div>
      <div className="cd-letter__actions">
        {letters.length > 1 && (
          <div className="cd-inbox__nav">
            <button className="cd-inbox__step" onClick={() => go(i - 1)} disabled={i === 0} aria-label="ההודעה הקודמת">
              {/* Mirrored by the browser in right-to-left text: this shows as an arrow to the right. */}
              ‹
            </button>
            <span className="cd-inbox__dots" aria-label={`הודעה ${i + 1} מתוך ${letters.length}`}>
              {letters.map((l, k) => (
                <span key={l.id} className={k === i ? 'is-on' : ''} />
              ))}
            </span>
            <button className="cd-inbox__step" onClick={() => go(i + 1)} disabled={i === letters.length - 1} aria-label="ההודעה הבאה">
              ›
            </button>
          </div>
        )}
        <PrimaryButton block onClick={onClose}>
          סגירה
        </PrimaryButton>
      </div>
    </div>
  );
}

const reducedMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/**
 * A new letter from Naor: first a sealed envelope that wiggles; a tap lifts the flap and the
 * letter rises out of it; then the letter alone, to read.
 */
function NewLetter({ letter, action, onRead }: { letter: Letter; action: string; onRead: () => void }) {
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'read'>('sealed');
  const open = () => {
    if (phase !== 'sealed') return;
    if (reducedMotion()) return setPhase('read');
    setPhase('opening');
    window.setTimeout(() => setPhase('read'), 1500);
  };
  const kicker = `${letter.label} · ${weekday(letter.date)} ${dayMonth(letter.date)}`;

  if (phase === 'read') {
    return (
      <div className="cd-letter" role="dialog" aria-modal="true" aria-label="מכתב">
        <div className="cd-letter__paper">
          <p className="cd-letter__kicker">{kicker}</p>
          <p className="cd-letter__text">{letter.text}</p>
        </div>
        <div className="cd-letter__actions">
          <PrimaryButton block onClick={onRead}>
            {action}
          </PrimaryButton>
        </div>
      </div>
    );
  }

  return (
    <div className="cd-letter cd-env-stage" role="dialog" aria-modal="true" aria-label="מכתב חדש">
      <p className="cd-env-stage__title">{phase === 'sealed' ? 'מכתב חדש בשבילך' : ' '}</p>
      <button className={`cd-env ${phase === 'opening' ? 'is-open' : ''}`} onClick={open} aria-label="לפתוח את המעטפה">
        <span className="cd-env__back" />
        <span className="cd-env__paper">
          <span className="cd-env__line" />
          <span className="cd-env__line" />
          <span className="cd-env__line is-short" />
        </span>
        <span className="cd-env__pocket" />
        <span className="cd-env__flap" />
        <span className="cd-env__seal" aria-hidden="true">
          ❤
        </span>
      </button>
      <p className="cd-env-stage__hint">{phase === 'sealed' ? 'לגעת במעטפה כדי לפתוח' : ' '}</p>
    </div>
  );
}

function DoorCard({ door, isSolved }: { door: Door; isSolved: (p: Puzzle) => boolean }) {
  const navigate = useNavigate();
  const [main, bonus] = puzzlesOf(door);
  const game = registry.get(main!.game);
  const bonusGame = bonus && registry.has(bonus.game) ? registry.get(bonus.game) : undefined;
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
      <PrimaryButton block onClick={() => navigate(playPath(main!.game, main!.seed, main!.d))}>
        {isSolved(main!) ? 'לשחק שוב' : 'לשחק'}
      </PrimaryButton>
      {bonus && bonusGame && (
        <>
          <p className="cd-sheet__kicker cd-sheet__bonus">✨ ובונוס: עוד אתגר מאחורי אותו חלון</p>
          <div className="cd-sheet__game">
            <CategoryIllustration category={bonusGame.meta.category} size={44} />
            <div>
              <h2 className="cd-sheet__name">{bonusGame.meta.name}</h2>
              <p className="cd-sheet__tag">{bonusGame.meta.tagline}</p>
            </div>
          </div>
          <PrimaryButton block onClick={() => navigate(playPath(bonus.game, bonus.seed, bonus.d))}>
            {isSolved(bonus) ? 'לשחק שוב בבונוס' : 'לשחק בבונוס'}
          </PrimaryButton>
        </>
      )}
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
