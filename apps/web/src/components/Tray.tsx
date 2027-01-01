import { LEAGUES, TOUR_STEP } from '@krazy/economy';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { toName } from '../app/labels';
import { useInstallOffer, useLine } from '../app/net';
import { isBirthday, useSettings } from '../app/settings';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { calledBack, ringing, useOnline } from '../online/account';
import { duelPath } from '../online/duel';
import { seasonId, seasonPrize, usePartyNews } from '../online/party';
import { howFar, usePass } from '../screens/Trail';
import { Coins } from './Coin';
import { DropChip } from './Drop';
import { useLeague } from './League';
import { InstallSheet } from './Net';
import { UpdateChip, useUpdateNews } from './UpdatePrompt';
import '../styles/tray.css';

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
  const { social } = useOnline(), { open: match, season } = usePartyNews(), cup = season?.last ? seasonPrize(season.lastPeak) : null, cupId = cup ? seasonId(season!.last!, cup.cup) : '', call = social?.duels.find((d) => ringing(d) || calledBack(d));
  const { l, at } = useLeague(), up = LEAGUES[l.league + 1], gap = at.up === null ? 0 : at.up - l.heat;
  const fresh = useUpdateNews(), offer = useInstallOffer() && wallet.results.length > 1, [how, setHow] = useState(false);
  const cards: Card[] = [];
  if (match && line) cards.push({ id: 'match', icon: '⏱️', title: 'חזרה למשחק!', line: 'הוא עוד לא נגמר', go: () => navigate(`/party/${match.id}`) });
  if (call && line) cards.push({ id: 'call', icon: '⚔️', title: <><bdi>{call.rival.name}</bdi> מחכה לך</>, line: 'להיכנס', go: () => navigate(ringing(call) ? '/together' : duelPath(call)) });
  if (cup && !wallet.bonusIds.has(cupId)) cards.push({ id: 'season', icon: '🏆', title: `גביע ${cup.cup} מהעונה`, line: <>לקחת <Coins n={cup.coins} size={13} /></>, go: () => (sfx.reveal('epic'), void wallet.present(cupId, cup.coins)) });
  if (pass.waits) cards.push({ id: 'pass', icon: '🎁', title: pass.waits === 1 ? 'פרס מחכה' : `${pass.waits} פרסים מחכים`, line: 'לקחת', go: () => navigate('/trail?take=1') });
  if (wallet.freePulls) cards.push({ id: 'claw', icon: '🕹️', title: wallet.freePulls === 1 ? 'מנוף חינם' : `${wallet.freePulls} מנופים חינם`, line: isBirthday(birthday) ? 'יום הולדת שמח!' : 'למשוך', go: () => navigate('/arcade/claw') });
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

