import { FIND_HOURS, krazykAt, LEAGUES, readKrazyk, TOUR_STEP, type Find } from '@krazy/economy';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { signatureOf } from '../arcade/signatures';
import { KrazykPic } from '../arcade/KrazykPic';
import { toName } from '../app/labels';
import { useInstallOffer, useLine } from '../app/net';
import { SNACK_COINS } from '../app/camp';
import { useSnack } from '../app/snacks';
import { isBirthday, useSettings } from '../app/settings';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { calledBack, ringing, useOnline } from '../online/account';
import { duelPath } from '../online/duel';
import { usePartyNews } from '../online/party';
import { howFar, usePass } from '../screens/Trail';
import { Coins } from './Coin';
import { DropChip } from './Drop';
import { useLeague } from './League';
import { InstallSheet } from './Net';
import { Sheet } from './Sheet';
import { UpdateChip, useUpdateNews } from './UpdatePrompt';
import '../styles/tray.css';

/* ---------- what one of them found ---------- */

let wanted = false;
const heard = new Set<() => void>();
const say = (on: boolean) => ((wanted = on), heard.forEach((f) => f()));
/** Opens what a Krazyk found, from wherever one is. */
export const openFind = () => say(true);
export function FindGift() {
  const open = useSyncExternalStore((f) => (heard.add(f), () => void heard.delete(f)), () => wanted);
  const { finds, takeFind } = useWallet(), [got, setGot] = useState<Find | null>(null);
  const next = () => {
    const f = finds.find((x) => x.id !== got?.id);
    if (!f) return close();
    setGot(f);
    sfx.reveal('rare');
    void takeFind(f.id);
  };
  const close = () => (say(false), setGot(null));
  useEffect(() => {
    if (open && !got) next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  if (!open || !got) return null;
  const k = readKrazyk(got.key)!, more = finds.filter((x) => x.id !== got.id).length;
  return createPortal(
    <Sheet open onClose={close} label="מצאו לך משהו">
      <div className="fnd" key={got.id}>
        <KrazykPic machine={k.series} i={k.i} size={120} className="is-bob" face="happy" mute />
        <h2>{krazykAt(k.series, k.i).name} מצא לך</h2>
        <strong>{got.coins ? <Coins n={got.coins} sign="+" size={26} /> : `+${got.tickets} 🎟️`}</strong>
        <p>״{signatureOf(got.key).tap}״</p>
        <button className="k-btn k-btn--primary" onClick={more ? next : close}>
          {more ? `לפתוח עוד ${more === 1 ? 'אחת' : more}` : 'תודה!'}
        </button>
      </div>
    </Sheet>,
    document.body,
  );
}

/* ---------- the tray ---------- */

interface Card {
  readonly id: string;
  readonly icon: string;
  readonly title: ReactNode;
  readonly line: ReactNode;
  readonly go: () => void;
}
/** A league is near when two or three games reach it. */
const NEAR = 60;
/**
 * What there is to do right now, up to three, each a tap away from being done. They go when they
 * are done. With nothing waiting there is one line, the way to the next prize.
 */
export function Tray({ onPlay }: { /** Starts a quick game at once. */ onPlay(): void }) {
  const navigate = useNavigate(), wallet = useWallet(), pass = usePass(), line = useLine(), { birthday } = useSettings();
  const { social } = useOnline(), { open: match } = usePartyNews(), call = social?.duels.find((d) => ringing(d) || calledBack(d));
  const { l, at } = useLeague(), up = LEAGUES[l.league + 1], gap = at.up === null ? 0 : at.up - l.heat;
  const fresh = useUpdateNews(), snack = useSnack(), offer = useInstallOffer() && wallet.results.length > 1, [how, setHow] = useState(false);
  const cards: Card[] = [];
  if (match && line) cards.push({ id: 'match', icon: '⏱️', title: 'חזרה למשחק!', line: 'הוא עוד לא נגמר', go: () => navigate(`/party/${match.id}`) });
  if (call && line) cards.push({ id: 'call', icon: '⚔️', title: <><bdi>{call.rival.name}</bdi> מחכה לך</>, line: 'להיכנס', go: () => navigate(ringing(call) ? '/together' : duelPath(call)) });
  if (pass.waits) cards.push({ id: 'pass', icon: '🎁', title: pass.waits === 1 ? 'פרס מחכה' : `${pass.waits} פרסים מחכים`, line: 'לקחת', go: () => navigate('/trail?take=1') });
  if (wallet.freePulls) cards.push({ id: 'claw', icon: '🕹️', title: wallet.freePulls === 1 ? 'מנוף חינם' : `${wallet.freePulls} מנופים חינם`, line: isBirthday(birthday) ? 'יום הולדת שמח!' : 'למשוך', go: () => navigate('/arcade/claw') });
  if (snack) cards.push({ id: 'snack', icon: '🍪', title: <><bdi>{snack.name}</bdi> השאיר לך חטיף</>, line: `לקחת ${SNACK_COINS} מטבעות`, go: () => (sfx.reveal('rare'), void wallet.present(snack.id, SNACK_COINS)) });
  if (up && gap > 0 && gap <= NEAR && l.heat > 0) cards.push({ id: 'league', icon: up.icon, title: `עוד ${gap} 🌶️ ${toName(up.name)}`, line: 'לשחק', go: onPlay });
  const chips: ReactNode[] = [];
  if (wallet.drops.length) chips.push(<DropChip key="drop" className="tray__chip" />);
  if (fresh) chips.push(<UpdateChip key="upd" wide />);
  if (!cards.length && !chips.length && (offer || how)) cards.push({ id: 'app', icon: '📲', title: 'Krazy על מסך הבית', line: 'מסך מלא, וגם בלי אינטרנט', go: () => setHow(true) });
  const room = Math.max(0, 3 - chips.length), shown = cards.slice(0, room), n = shown.length + chips.length;
  return (
    <section className={`tray is-${n || 1}`} aria-label="מה מחכה עכשיו">
      {shown.map((c) => (
        <button key={c.id} className={`tray__card is-${c.id}`} onClick={c.go}>
          <span aria-hidden="true">{c.icon}</span>
          <b>{c.title}</b>
          <small>{c.line}</small>
        </button>
      ))}
      {chips}
      {!n && (
        <button className="tray__card is-way" onClick={() => navigate('/trail')}>
          <span aria-hidden="true">🎁</span>
          <b>{howFar(pass)} לפרס הבא</b>
          <i className="hx__bar">
            <i style={{ transform: `scaleX(${1 - pass.left / TOUR_STEP})` }} />
          </i>
        </button>
      )}
      <InstallSheet open={how} onClose={() => setHow(false)} />
    </section>
  );
}

/* ---------- what to do with them ---------- */

/** Everything there is to do with a Krazyk, each one tap from home, and each where it belongs. */
export function Acts() {
  const navigate = useNavigate(), { finds, shelf } = useWallet(), [out, setOut] = useState(false);
  if (!shelf.count.size) return null;
  const all = [
    { icon: '🐾', name: 'משלחת', n: finds.length, go: () => (finds.length ? openFind() : setOut(true)) },
    { icon: '🎪', name: 'לשחק בגן', n: 0, go: () => navigate('/shelf?play') },
    { icon: '🍳', name: 'לבשל', n: 0, go: () => navigate('/arcade/mine?show=snack') },
    { icon: '📸', name: 'לצלם', n: 0, go: () => navigate('/arcade/mine?show=photo') },
    { icon: '🌳', name: 'לבקר חבר', n: 0, go: () => navigate('/shelf?visit') },
  ];
  return (
    <nav className="acts" aria-label="מה עושים עם הקרייזיקים">
      {all.map((a) => (
        <button key={a.name} onClick={a.go} aria-label={a.n ? `${a.name}, ${a.n} מחכים` : a.name}>
          <span aria-hidden="true">{a.icon}</span>
          {a.name}
          {a.n > 0 && <em>{a.n}</em>}
        </button>
      ))}
      <Sheet open={out} onClose={() => setOut(false)} label="המשלחת">
        <div className="fnd">
          <h2>הם יצאו לחפש 🐾</h2>
          <p>{[...FIND_HOURS].filter((h) => h > new Date().getHours()).length ? `המשלחת הבאה חוזרת ב־${FIND_HOURS.find((h) => h > new Date().getHours())}:00` : 'המשלחת הבאה חוזרת מחר בבוקר'}</p>
          <p>יוצאים קרייזיקים שכבר מכירים אותך. ככל שקרובים יותר, מוצאים יותר.</p>
          <button className="k-btn k-btn--primary" onClick={() => navigate('/shelf')}>
            לגן, להתקרב אליהם
          </button>
        </div>
      </Sheet>
    </nav>
  );
}
