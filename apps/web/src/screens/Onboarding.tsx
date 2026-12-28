import { exportAll, importAll, isBackup } from '@krazy/storage';
import { IsoThumb, PrimaryButton } from '@krazy/ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { registry } from '../app/games';
import { fullBirthday, updateSettings, useSettings, type Gender } from '../app/settings';
import { DEFAULT_AVATAR, HAIR_COLORS, HAIR_STYLES, SKIN_TONES, WEAR, type Avatar } from '@krazy/economy';
import { HAIR_NAMES, saveAvatar, SKIN_NAMES } from '../app/avatar';
import { AccountForm } from '../components/AccountForm';
import { GameIcon } from '../components/GameIcon';
import { online, signedOut } from '../online/account';
import { ServerError } from '../online/api';
import { Face } from '../online/faces';
import { invitedBy } from '../online/invite';
import { BirthdayPicker, GenderPicker } from './Welcome';

const Logo = () => <img className="welcome__logo" src={`${import.meta.env.BASE_URL}brand/logo.webp?v=4`} alt="Krazy" width={900} height={417} decoding="async" />;

/** Set once the account question was answered on this device: it is asked by itself only once. */
const ASKED = 'krazy.seen.account';
export const accountAsked = () => {
  try {
    return localStorage.getItem(ASKED) !== null;
  } catch {
    return true;
  }
};
const markAsked = () => {
  try {
    localStorage.setItem(ASKED, '1');
  } catch {
    // Asked again next time.
  }
};

type Step = 'story' | 'account' | 'about';

/**
 * The way in: a few pages about the game to swipe through, an account, and what to call the
 * player. Someone already playing without an account (`playing`) is only offered one, and may pass.
 */
export function Onboarding({ playing, onDone }: { playing: boolean; onDone(): void }) {
  // Signed in but never got to the last step: that is where it goes on.
  const [step, setStep] = useState<Step>(() => (playing || signedOut() ? 'account' : online().session ? 'about' : 'story'));
  const [out] = useState(signedOut);
  const [mode, setMode] = useState<'in' | 'up'>(out ? 'in' : 'up');
  const { welcomed } = useSettings();
  const finish = () => {
    markAsked();
    onDone();
  };
  const entered = (mode: 'in' | 'up', shownName: string) => {
    markAsked();
    if (mode === 'up' && shownName) updateSettings({ name: shownName });
    // An existing account brings its own name, city and settings: the app starts again with them.
    if (mode === 'in') return window.location.reload();
    if (welcomed) finish();
    else setStep('about');
  };
  if (step === 'story') return <Story onPick={(m) => (setMode(m), setStep('account'))} />;
  if (step === 'account') return <Account playing={playing && !out} out={out} mode={mode} onBack={() => setStep('story')} onEntered={entered} onSkip={() => (welcomed ? finish() : (markAsked(), setStep('about')))} />;
  return <About onDone={finish} />;
}

/* ---------- the story ---------- */

function Story({ onPick }: { onPick(mode: 'in' | 'up'): void }) {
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
      text: 'תשחץ, סודוקו, וורדל, נחשיר ועוד. מאות שלבים בכל משחק, מקליל ועד Krazy.',
      art: (
        <div className="story__games">
          {games.slice(0, 16).map((g) => (
            <GameIcon key={g.meta.id} id={g.meta.id} size={56} />
          ))}
        </div>
      ),
    },
    {
      title: 'עיר משלך',
      text: 'כל פתרון מביא כוכבים, והכוכבים בונים בתים, גנים ורחובות.',
      art: (
        <div className="story__city">
          {['tree', 'cafe', 'pink-house', 'flower-shop', 'lighthouse', 'lamp'].map((id) => (
            <IsoThumb key={id} id={id} size={104} />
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
        <PrimaryButton block onClick={() => onPick('up')}>
          הרשמה
        </PrimaryButton>
        <button className="k-btn k-btn--secondary k-btn--block" onClick={() => onPick('in')}>
          התחברות
        </button>
      </div>
    </div>
  );
}

/* ---------- the account ---------- */

function Account({ playing, out, mode, onBack, onEntered, onSkip }: { playing: boolean; out: boolean; mode: 'in' | 'up'; onBack(): void; onEntered(mode: 'in' | 'up', shownName: string): void; onSkip(): void }) {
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
      <h1 className="welcome__title">{playing ? 'לשמור את ההתקדמות' : out ? 'להתראות בקרוב' : mode === 'in' ? 'טוב לראות אותך' : 'נרשמים ומשחקים'}</h1>
      <p className="welcome__sub">{playing ? 'עם חשבון, הכוכבים והעיר נשמרים גם אם הטלפון מתחלף, ואפשר להתחרות בחברים.' : out ? 'התנתקת. כדי לחזור לשחק, מתחברים שוב.' : 'שם משתמש וסיסמה, וזהו. ההתקדמות נשמרת, וחברים יכולים למצוא אותך.'}</p>
      <div className="welcome__account">
        <AccountForm start={mode} askName={!playing} onDone={onEntered} onError={(e) => setOffline(e instanceof ServerError && (e.code === 'offline' || e.status >= 500))} />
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

/** The character: a look put together with arrows, and how the town speaks to it. */
function About({ onDone }: { onDone(): void }) {
  const settings = useSettings();
  const named = settings.name.trim() || online().session?.name || '';
  const [name, setName] = useState(named);
  const [birthday, setBirthday] = useState(settings.birthday);
  const [gender, setGender] = useState<Gender>(settings.gender);
  const [look, setLook] = useState<Avatar>(DEFAULT_AVATAR);
  const rows: { label: string; value: string; step(by: number): void }[] = [
    { label: 'תסרוקת', value: HAIR_STYLES.find((h) => h.id === look.hair)!.name, step: (by) => setLook({ ...look, hair: pick(HAIR_STYLES.map((h) => h.id), look.hair, by) }) },
    { label: 'צבע שיער', value: HAIR_NAMES[HAIR_COLORS.indexOf(look.hairColor as never)] ?? '', step: (by) => setLook({ ...look, hairColor: pick<string>(HAIR_COLORS, look.hairColor, by) }) },
    { label: 'גוון עור', value: SKIN_NAMES[SKIN_TONES.indexOf(look.skin as never)] ?? '', step: (by) => setLook({ ...look, skin: pick<string>(SKIN_TONES, look.skin, by) }) },
    { label: 'חולצה', value: TOPS.find((t) => t.id === look.top)?.name.replace('חולצה ', '') ?? '', step: (by) => setLook({ ...look, top: pick(TOPS.map((t) => t.id), look.top, by) }) },
  ];
  const go = () => {
    saveAvatar(look);
    updateSettings({ name: name.trim().slice(0, 20), birthday: fullBirthday(birthday), gender, welcomed: true });
    // Straight into a first short game, unless a friend's link is waiting to be opened.
    if (!invitedBy()) window.location.hash = '#/play/zip?seed=stage%3Azip%3A1&d=1';
    onDone();
  };
  return (
    <div className="welcome">
      <h1 className="welcome__title">{name.trim() ? `נעים להכיר, ${name.trim()}` : 'הדמות שלך'}</h1>
      <p className="welcome__sub">כך תופיע הדמות שלך בעיר ובתחרויות. אפשר לשנות בכל רגע.</p>
      <form
        className="welcome__form"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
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
        {!named && (
          <label className="welcome__field">
            <span>איך לקרוא לך?</span>
            <input className="city-name__input" value={name} onChange={(e) => setName(e.target.value)} placeholder="השם שלך" maxLength={20} dir="rtl" autoComplete="given-name" />
          </label>
        )}
        <div className="welcome__field">
          <span>איך לפנות?</span>
          <GenderPicker value={gender} onChange={setGender} />
        </div>
        <div className="welcome__field">
          <span>מתי יום ההולדת? (לא חובה)</span>
          <BirthdayPicker value={birthday} onChange={setBirthday} />
          <small>ביום הזה כל העיירה תחגוג איתך, ותחכה לך מתנה.</small>
        </div>
        <PrimaryButton block type="submit">
          {invitedBy() ? 'יאללה, מתחילים' : 'למשחק הראשון'}
        </PrimaryButton>
      </form>
    </div>
  );
}
