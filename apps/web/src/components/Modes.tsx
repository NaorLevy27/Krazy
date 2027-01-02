import { heatLevel, STATIONS, STORY } from '@krazy/economy';
import type { SavedGame } from '@krazy/storage';
import { formatClock } from '@krazy/ui';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { registry } from '../app/games';
import { MODES, offered, setMode, useMode, useRooms, type Mode, type Side } from '../app/modes';
import { sfx } from '../app/sound';
import { store } from '../app/store';
import { useWallet } from '../app/wallet';
import { useOnline } from '../online/account';
import { usePartyNews } from '../online/party';
import { playPath } from '../session/challenge';
import { GameIcon } from './GameIcon';
import { NeedsNet } from './Net';
import { useDialogFocus } from './useDialogFocus';
import '../styles/modes.css';
import '../styles/tray.css';

/** Where one stands in a mode says more than a description, when there is something to say. */
export function useModeLine() {
  const { story, heat } = useWallet(), { social } = useOnline(), { flames } = usePartyNews();
  const on = social?.friends.filter((f) => f.online).length ?? 0, here = story.next;
  return (m: Mode) =>
    m.id === 'story' ? (here ? `פרק ${here.chapter + 1}, תחנה ${here.station + 1} מתוך ${STATIONS}` : story.waits !== null ? `פרק ${story.waits + 1} נפתח ברמה ${STORY[story.waits]!.heat}, יש לך ${heatLevel(heat.total).level}` : 'הסיפור הושלם!')
    : m.id === 'ranked' && flames ? `הטוב מחמישה. הדירוג שלך: ${flames} 🔥`
    : m.id === 'together' && on ? (on === 1 ? 'חבר אחד מחובר עכשיו' : `${on} חברים מחוברים עכשיו`)
    : m.line;
}
/** What is there on one side: a name, one line, how long, and what it gives. A tap starts it. */
function Cards({ side, onPick }: { side: Side; onPick(m: Mode): void }) {
  const up = useRooms(), line = useModeLine();
  return (
    <div className="modes">
      {MODES.filter((m) => m.side === side && offered(m, up)).map((m) => (
        <button key={m.id} className={`mode is-${m.id}`} onClick={() => (sfx.tap(), setMode(m.id), onPick(m))} aria-label={`${m.name}. ${line(m)}. ${m.time}. ${m.gain}`}>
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
/** A game that was left in the middle. */
function Half() {
  const navigate = useNavigate(), [half, setHalf] = useState<SavedGame | null>(null);
  useEffect(() => {
    let alive = true;
    void store.recentGames(40).then((all) => alive && setHalf(all.find((g) => registry.has(g.gameId) && !g.solved && g.elapsedMs > 3_000) ?? null));
    return () => {
      alive = false;
    };
  }, []);
  if (!half) return null;
  return (
    <button className="modes__half" onClick={() => navigate(playPath(half.gameId, half.seed, half.difficulty as never))}>
      <GameIcon id={half.gameId} size={34} />
      <span>
        <b>להמשיך מאיפה שעצרת</b>
        <small>
          {registry.get(half.gameId).meta.name} · {formatClock(half.elapsedMs)}
        </small>
      </span>
      <i aria-hidden="true">‹</i>
    </button>
  );
}
/** The ways to play, alone or online. Choosing one starts it; the side it is on is the one that opens next time. */
export function ModeDrawer({ open, onClose, onQuick }: { open: boolean; onClose(): void; onQuick(): void }) {
  const navigate = useNavigate(), panel = useRef<HTMLDivElement>(null), up = useRooms(), at = useMode(), [side, setSide] = useState<Side>(at.side);
  useDialogFocus(panel, open);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, onClose]);
  return createPortal(
    <div className={`drw ${open ? 'is-open' : ''}`} aria-hidden={!open}>
      <div className="drw__scrim" onClick={onClose} />
      <div ref={panel} className="drw__panel" role="dialog" aria-modal="true" aria-label="מצבי משחק">
        <header>
          <h2>מה משחקים?</h2>
          <button onClick={onClose} aria-label="סגירה">
            ✕
          </button>
        </header>
        <div className="modes__sides" role="tablist" aria-label="עם מי משחקים">
          {([['solo', '🎯', 'לבד'], ['online', '🌐', 'אונליין']] as const).map(([id, icon, name]) => (
            <button key={id} role="tab" aria-selected={side === id} onClick={() => setSide(id)}>
              <span aria-hidden="true">{icon}</span>
              {name}
            </button>
          ))}
        </div>
        {open && (side === 'solo' ? <Half /> : <NeedsNet what="משחקים עם אחרים" />)}
        <Cards side={side} onPick={(m) => (onClose(), m.id === 'quick' ? onQuick() : navigate(m.to))} />
        {side === 'online' && !up && <p className="modes__soon">מדורג וחדרים נפתחים כשיש חיבור לרשת.</p>}
      </div>
    </div>,
    document.body,
  );
}
