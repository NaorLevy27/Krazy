import { statueUrl } from '@krazy/ui';
import { exportAll, importAll, isBackup } from '@krazy/storage';
import { PrimaryButton } from '@krazy/ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { registry } from '../app/games';
import { updateSettings, useSettings, type Gender } from '../app/settings';
import { DEFAULT_AVATAR, HAIR_COLORS, HAIR_STYLES, SKIN_TONES, WEAR, type Avatar } from '@krazy/economy';
import { HAIR_NAMES, saveAvatar, SKIN_NAMES } from '../app/avatar';
import { AccountForm } from '../components/AccountForm';
import { GameIcon } from '../components/GameIcon';
import { online, signedOut } from '../online/account';
import { ServerError } from '../online/api';
import { Face } from '../online/faces';
import { PushCard } from '../online/PushCard';
import { usePush } from '../online/push';
import { invitedBy } from '../online/invite';
import { GenderPicker } from './Welcome';

const Logo = () => <img className="welcome__logo" src={`${import.meta.env.BASE_URL}brand/logo.webp?v=4`} alt="Krazy" width={900} height={417} decoding="async" />;

/** The first game anyone meets: the one the opening pages promise. */
const FIRST_GAME = '#/play/crossword?seed=stage%3Acrossword%3A1&d=1';

/** Set once the account question was answered on this device: it is asked by itself only once. */
const ASKED = 'krazy.seen.account';
export const accountAsked = () => {
  try {
    return localStorage.getItem(ASKED) !== null;
  } catch {
    return true;
  }
};
/** Whoever has never chosen a character does it after a first game. An account is asked for only where it is needed: to send an invitation. */
export const OFFER = 'krazy:offer';
export const needsLook = () => {
  try {
    return !online().session && !accountAsked() && localStorage.getItem('krazy.avatar') === null;
  } catch {
    return false;
  }
};
export const offerLook = () => void (needsLook() && window.dispatchEvent(new Event(OFFER)));

const markAsked = () => {
  try {
    localStorage.setItem(ASKED, '1');
  } catch {
    // Asked again next time.
  }
};

type Step = 'story' | 'account' | 'about';

/**
 * The way in: a few pages about the game to swipe through, and straight into a first game. The
 * character comes after it (`playing`). An account is for whoever wants one, here or when a friend
 * is invited.
 */
export function Onboarding({ playing, onDone }: { playing: boolean; onDone(): void }) {
  // Signed in but never got to the last step: that is where it goes on.
  const [step, setStep] = useState<Step>(() => (signedOut() ? 'account' : playing || online().session ? 'about' : 'story'));
  const [out] = useState(signedOut);
  const [mode, setMode] = useState<'in' | 'up'>(out ? 'in' : 'up');
  const { welcomed, name } = useSettings();
  const play = () => {
    updateSettings({ welcomed: true });
    window.location.hash = FIRST_GAME;
    onDone();
  };
  const finish = () => {
    markAsked();
    onDone();
  };
  const entered = (mode: 'in' | 'up', shownName: string) => {
    markAsked();
    if (mode === 'up' && shownName) updateSettings({ name: shownName });
    // An existing account brings its own name, city and settings: the app starts again with them.
    if (mode === 'in') return window.location.reload();
    // Someone who played as a guest still has no name and no character.
    if (welcomed && name) finish();
    else setStep('about');
  };
  if (step === 'story') return <Story onPlay={play} onPick={(m) => (setMode(m), setStep('account'))} />;
  if (step === 'account') return <Account playing={playing && !out} named={!!name} out={out} mode={mode} onBack={() => setStep('story')} onEntered={entered} onSkip={() => (welcomed ? finish() : (markAsked(), setStep('about')))} />;
  return <About played={welcomed} onDone={finish} />;
}

/* ---------- the story ---------- */

function Story({ onPlay, onPick }: { onPlay(): void; onPick(mode: 'in' | 'up'): void }) {
  const rail = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const me = DEFAULT_AVATAR;
  const from = invitedBy();
  const games = registry.list();
  const pages: { title: string; text: string; art: ReactNode }[] = [
    {
      title: from ? `הזמנה לשחק מ${from}` : 'עולם קטן של אתגרים',
      text: 'פאזלים, מילים ומדינות. דקה בתור לקפה או ערב שלם, מה שבא.',
      art: <Logo />,
    },
    {
      title: `${games.length} משחקים שונים`,
      text: 'תשחץ, סודוקו, וורדל, נחשיר ועוד, לבד או בקרב מול חבר. מקליל ועד Krazy.',
      art: (
        <div className="story__games">
          {games.map((g) => (
            <GameIcon key={g.meta.id} id={g.meta.id} size={44} />
          ))}
        </div>
      ),
    },
    {
      title: 'אולם ארקייד',
      text: 'כל פתרון מביא מטבעות, ובהם בונים ארקייד משלך: מכונה על כל משחק ששולטים בו, תלבושות, שלטים ופסלי הישג.',
      art: (
        <div className="story__city">
          {([['zip', 1], ['crossword', 3], ['sudoku', 2], ['globle', 4], ['pairs', 3], ['flow', 2]] as const).map(([id, tier]) => (
            <img key={id} className="kzk" src={statueUrl(id, tier)} width={72} height={96} alt="" />
          ))}
        </div>
      ),
    },
    {
      title: 'מי פותר יותר?',
      text: 'תחרות מול חברים על אותם לוחות בדיוק: ביחד באותו רגע, או כל אחד מתי שנוח.',
      art: (
        <div className="versus">
          <span className="is-up">
            <Face avatar={me} full cheer />
          </span>
          <i aria-hidden="true">VS</i>
          <span>
            <Face avatar={{ hair: 'short', hairColor: '#3B2A26', top: 'hoodie' }} full />
          </span>
        </div>
      ),
    },
  ];
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const seen = new IntersectionObserver((all) => all.forEach((e) => e.isIntersecting && setAt([...el.children].indexOf(e.target))), { root: el, threshold: 0.6 });
    [...el.children].forEach((c) => seen.observe(c));
    return () => seen.disconnect();
  }, []);
  const go = (i: number) => {
    const el = rail.current, to = el?.children[i];
    if (!el || !to) return;
    el.scrollBy({ left: to.getBoundingClientRect().left - el.getBoundingClientRect().left, behavior: 'smooth' });
  };
  return (
    <div className="story">
      <div className="story__rail" ref={rail} tabIndex={0} aria-label="על המשחק">
        {pages.map((p, i) => (
          <section key={p.title} aria-label={`${i + 1} מתוך ${pages.length}`}>
            <div className="story__art">{p.art}</div>
            <h1 className="welcome__title">{p.title}</h1>
            <p className="welcome__sub">{p.text}</p>
          </section>
        ))}
      </div>
      <div className="story__dots">
        {pages.map((p, i) => (
          <button key={p.title} className={i === at ? 'is-on' : ''} aria-label={`עמוד ${i + 1}`} aria-current={i === at} onClick={() => go(i)} />
        ))}
      </div>
      <div className="story__foot">
        {/* A friend's link needs an account to answer it; anyone else plays first. */}
        <PrimaryButton block onClick={() => (from ? onPick('up') : onPlay())}>
          {from ? 'הרשמה' : 'לשחק עכשיו'}
        </PrimaryButton>
        <div className="story__more">
          <button className="k-btn k-btn--secondary" onClick={() => (from ? onPlay() : onPick('up'))}>
            {from ? 'קודם לשחק' : 'הרשמה'}
          </button>
          <button className="k-btn k-btn--secondary" onClick={() => onPick('in')}>
            התחברות
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- the account ---------- */

function Account({ playing, named, out, mode, onBack, onEntered, onSkip }: { playing: boolean; named: boolean; out: boolean; mode: 'in' | 'up'; onBack(): void; onEntered(mode: 'in' | 'up', shownName: string): void; onSkip(): void }) {
  // With no connection there is no way to sign up: the game is still there to play.
  const [offline, setOffline] = useState(() => navigator.onLine === false);
  const [note, setNote] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const restore = async (f?: File) => {
    if (!f) return;
    try {
      const data: unknown = JSON.parse(await f.text());
      if (!isBackup(data)) return setNote('זה לא קובץ גיבוי של Krazy.');
      const here = await exportAll();
      if ((here.games.length > 0 || here.meta.length > 0) && !window.confirm('לשחזר מהקובץ? מה שיש עכשיו על המכשיר יוחלף.')) return;
      await importAll(data);
      window.location.reload();
    } catch {
      setNote('לא הצלחנו לקרוא את הקובץ.');
    }
  };
  return (
    <div className="welcome">
      <Logo />
      {playing && <p className="welcome__sub">לשמור את מה שהרווחת? שם משתמש וסיסמה, בלי אימייל. ההתקדמות נשמרת בענן, ואפשר להתחרות בחברים.</p>}
      <div className="welcome__account">
        <AccountForm start={mode} askName={!playing || !named} onDone={onEntered} onError={(e) => setOffline(e instanceof ServerError && (e.code === 'offline' || e.status >= 500))} />
      </div>
      {note && (
        <p className="welcome__sub" role="alert">
          {note}
        </p>
      )}
      {!playing && (
        <button className="welcome__skip" onClick={onBack}>
          על המשחק
        </button>
      )}
      <button className="welcome__skip" onClick={() => file.current?.click()}>
        יש לי קובץ גיבוי
      </button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void restore(e.target.files?.[0])} />
      {(playing || offline) && (
        <button className="welcome__skip" onClick={onSkip}>
          {playing ? 'אולי אחר כך' : 'לשחק בינתיים בלי חשבון'}
        </button>
      )}
    </div>
  );
}

/* ---------- about the player ---------- */

const TOPS = WEAR.filter((w) => w.slot === 'top' && w.price === 0);
const pick = <T,>(list: readonly T[], now: T, by: number) => list[(list.indexOf(now) + by + list.length) % list.length]!;

/** The character, then how the town speaks to it, then notifications: one thing on each page. */
function About({ played, onDone }: { played: boolean; onDone(): void }) {
  const settings = useSettings();
  const push = usePush();
  const [page, setPage] = useState<'look' | 'words' | 'push'>('look');
  const [gender, setGender] = useState<Gender>(settings.gender);
  const [look, setLook] = useState<Avatar>(DEFAULT_AVATAR);
  const name = settings.name.trim() || online().session?.name || '';
  const rows: { label: string; value: string; step(by: number): void }[] = [
    { label: 'תסרוקת', value: HAIR_STYLES.find((h) => h.id === look.hair)!.name, step: (by) => setLook({ ...look, hair: pick(HAIR_STYLES.map((h) => h.id), look.hair, by) }) },
    { label: 'צבע שיער', value: HAIR_NAMES[HAIR_COLORS.indexOf(look.hairColor as never)] ?? '', step: (by) => setLook({ ...look, hairColor: pick<string>(HAIR_COLORS, look.hairColor, by) }) },
    { label: 'גוון עור', value: SKIN_NAMES[SKIN_TONES.indexOf(look.skin as never)] ?? '', step: (by) => setLook({ ...look, skin: pick<string>(SKIN_TONES, look.skin, by) }) },
    { label: 'חולצה', value: TOPS.find((t) => t.id === look.top)?.name.replace('חולצה ', '') ?? '', step: (by) => setLook({ ...look, top: pick(TOPS.map((t) => t.id), look.top, by) }) },
  ];
  const finish = () => {
    updateSettings({ name: name.slice(0, 20), gender, welcomed: true });
    // Straight into a first game, unless there was one already or a friend's link is waiting to be opened.
    if (!played && !invitedBy()) window.location.hash = FIRST_GAME;
    onDone();
  };
  if (page === 'look')
    return (
      <div className="welcome">
        <div className="ask">
          <h1 className="welcome__title">{name ? `נעים להכיר, ${name}` : 'הדמות שלך'}</h1>
          <p className="welcome__sub">זו הדמות שלך באולם ובתחרויות.</p>
          <div className="look">
            <Face avatar={look} full />
            <div className="look__rows">
              {rows.map((r) => (
                <div key={r.label} role="group" aria-label={r.label}>
                  <button type="button" onClick={() => r.step(-1)} aria-label={`${r.label}: הקודם`}>
                    ›
                  </button>
                  <span aria-live="polite">
                    <small>{r.label}</small>
                    {r.value}
                  </span>
                  <button type="button" onClick={() => r.step(1)} aria-label={`${r.label}: הבא`}>
                    ‹
                  </button>
                </div>
              ))}
            </div>
          </div>
          <button className="k-btn k-btn--primary ask__go" onClick={() => (saveAvatar(look), setPage('words'))}>
            זה אני!
          </button>
        </div>
      </div>
    );
  if (page === 'words')
    return (
      <div className="welcome">
        <div className="ask">
          <h1 className="welcome__title">איך לפנות אליך?</h1>
          <p className="welcome__sub">כדי שהמשחק ידבר נכון.</p>
          <GenderPicker value={gender} onChange={setGender} />
          <button className="k-btn k-btn--primary ask__go" onClick={() => (push === 'off' && online().session ? setPage('push') : finish())}>
            {push === 'off' ? 'הלאה' : played || invitedBy() ? 'יאללה, מתחילים' : 'למשחק הראשון'}
          </button>
        </div>
      </div>
    );
  return (
    <div className="welcome">
      <div className="ask">
        <PushCard onDone={finish} />
        <button className="welcome__skip" onClick={finish}>
          {push === 'off' ? 'אולי אחר כך' : played ? 'יאללה, ממשיכים' : 'למשחק הראשון'}
        </button>
      </div>
    </div>
  );
}
