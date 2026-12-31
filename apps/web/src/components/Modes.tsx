import { heatLevel, STATIONS, STORY } from '@krazy/economy';
import { useNavigate } from 'react-router-dom';
import { MODES, offered, setMode, useMode, useRooms, type Mode } from '../app/modes';
import { useWallet } from '../app/wallet';
import { useOnline } from '../online/account';
import { usePartyNews } from '../online/party';
import { Sheet } from './Sheet';
import '../styles/modes.css';

/** The six cards: a name, one line, how long, and what it gives. A tap plays, and is remembered. */
export function ModeCards({ tall = false }: { /** Fills the screen it is on. */ tall?: boolean }) {
  const navigate = useNavigate(), at = useMode(), up = useRooms(), { story, heat } = useWallet(), { social } = useOnline(), { flames } = usePartyNews();
  const on = social?.friends.filter((f) => f.online).length ?? 0, here = story.next;
  // Where one stands says more than a description, when there is something to say.
  const line = (m: Mode) =>
    m.id === 'story' ? (here ? `פרק ${here.chapter + 1}, תחנה ${here.station + 1} מתוך ${STATIONS}` : story.waits !== null ? `פרק ${story.waits + 1} נפתח ברמה ${STORY[story.waits]!.heat}, יש לך ${heatLevel(heat.total).level}` : 'הסיפור הושלם!')
    : m.id === 'ranked' && flames ? `אחד על אחד. יש לך ${flames} 🔥`
    : m.id === 'together' && on ? (on === 1 ? 'חבר אחד מחובר עכשיו' : `${on} חברים מחוברים עכשיו`)
    : m.line;
  return (
    <div className={`modes ${tall ? 'is-tall' : ''}`}>
      {MODES.filter((m) => offered(m, up)).map((m) => (
        <button key={m.id} className={`mode is-${m.id} ${m.id === at.id ? 'is-last' : ''}`} onClick={() => (setMode(m.id), navigate(m.to))} aria-label={`${m.name}. ${line(m)}. ${m.time}. ${m.gain}`}>
          <i aria-hidden="true">{m.icon}</i>
          <b>{m.name}</b>
          <small>{line(m)}</small>
          <span>
            <em>⏱️ {m.time}</em>
            <em>{m.gain}</em>
          </span>
        </button>
      ))}
    </div>
  );
}
export function ModeSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  return (
    <Sheet open={open} onClose={onClose} label="מצבי משחק">
      {open && (
        <div className="modes__sheet">
          <h2>איך משחקים?</h2>
          <ModeCards />
        </div>
      )}
    </Sheet>
  );
}
