import { DIFFICULTY_LABEL } from '../app/labels';
import { formatClock } from '@krazy/ui';
import { useRef, useState } from 'react';
import { endRace, ghostOf, raceFor, type Race } from '../app/ghosts';
import { recordAt, useRecords } from '../app/records';
import { updateSettings, useSettings } from '../app/settings';
import { useOnline } from '../online/account';
import { Face } from '../online/faces';
import { iso } from '../online/names';
import { useFriendRoom } from '../online/rooms';
import { Sheet } from './Sheet';
import '../styles/ghost.css';

/**
 * The ghost to race in this game: one that was set off at a machine, or whoever the switch is on.
 * `over`: the game ended, so what was raced stays as it was, whatever became of the record.
 */
export function useGhost(game: string, d: number, off: boolean, over: boolean): { readonly race: Race | null; readonly on: boolean } {
  const { ghost } = useSettings(), mine = recordAt(useRecords(), game, d), { social } = useOnline();
  const friend = social?.friends.find((f) => f.id === ghost), card = useFriendRoom(!off && friend ? friend.id : null);
  const set = off ? null : raceFor(game, d), last = useRef<Race | null>(null);
  if (!over) {
    const theirs = card?.times[`${game}:${d}`], own = mine && ghostOf(game, d);
    last.current = off ? null : (set ?? (ghost === 'me' ? mine && { game, d, ms: mine.ms, p: own?.ms === mine.ms ? own.p : [[100, 100]], who: 'השיא שלי', mine: true } : friend && theirs ? { game, d, ms: theirs[0], p: theirs[1] ?? [[100, 100]], who: iso(friend.name), mine: false } : null));
  }
  return { race: last.current, on: !off && (set !== null || ghost === 'me' || friend !== undefined) };
}
/** What the switch says now. */
export function useGhostName(): string {
  const { ghost } = useSettings(), { social } = useOnline();
  return ghost === 'me' ? 'מול השיא שלי' : (social?.friends.find((f) => f.id === ghost)?.name ?? 'כבוי');
}

/** The switch: off, one's own record, or a friend's. One for every game, the day's ones too. */
export function GhostSheet({ open, onClose, game, d }: { open: boolean; onClose(): void; /** Inside a game: says the times at this level. */ game?: string; d?: number }) {
  const { ghost } = useSettings(), { social } = useOnline(), records = useRecords();
  const mine = game && d ? recordAt(records, game, d) : null;
  const friends = social?.friends ?? [], at = friends.some((f) => f.id === ghost) || ghost === 'me' ? ghost : '';
  const pick = (id: string) => (endRace(), updateSettings({ ghost: id }), onClose());
  return (
    <Sheet open={open} onClose={onClose} label="מרוץ רפאים">
      {open && (
        <div className="gh">
          <h2>👻 מרוץ רפאים</h2>
          <Sample />
          <p>פס קטן מעל הלוח מראה מי מתקדם מהר יותר. זה רק בשביל האתגר, בלי פרסים ובלי הפסדים.</p>
          <div role="radiogroup" aria-label="מול מי">
            <button role="radio" aria-checked={at === ''} onClick={() => pick('')}>
              <i aria-hidden="true">🚫</i>
              <b>כבוי</b>
            </button>
            <button role="radio" aria-checked={at === 'me'} onClick={() => pick('me')}>
              <i aria-hidden="true">🏁</i>
              <span>
                <b>השיא שלי</b>
                {game && d && <small>{mine ? <>{DIFFICULTY_LABEL[d as 1]}: <bdi dir="ltr">{formatClock(mine.ms)}</bdi></> : `עוד אין שיא ברמת ${DIFFICULTY_LABEL[d as 1]}. פותרים בלי רמז, והוא נשמר`}</small>}
              </span>
            </button>
            {!friends.length && (
              <button role="radio" aria-checked={false} disabled>
                <i aria-hidden="true">👥</i>
                <span>
                  <b>חבר או חברה</b>
                  <small>כשיצטרפו אליך ל־Krazy, הפס שלהם ירוץ כאן מול שלך</small>
                </span>
              </button>
            )}
            {friends.map((f) => (
              <Rival key={f.id} id={f.id} name={f.name} avatar={f.avatar} on={at === f.id} spot={game && d ? `${game}:${d}` : null} onPick={() => pick(f.id)} />
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}
function Rival({ id, name, avatar, on, spot, onPick }: { id: string; name: string; avatar: unknown; on: boolean; spot: string | null; onPick(): void }) {
  const card = useFriendRoom(spot ? id : null), t = spot ? card?.times[spot] : null;
  const none = !!spot && card !== undefined && !t;
  return (
    <button role="radio" aria-checked={on} disabled={none && !on} onClick={onPick}>
      <i>
        <Face avatar={avatar} />
      </i>
      <span>
        <b dir="auto">{name}</b>
        {spot && <small>{card === undefined ? 'בודקים את הזמן…' : t ? <>הזמן לנצח ברמה הזאת: <bdi dir="ltr">{formatClock(t[0])}</bdi></> : 'עוד לא פתרו את זה ברמה הזאת. כשיפתרו, הפס שלהם יופיע כאן'}</small>}
      </span>
    </button>
  );
}
/** What it looks like while playing. */
function Sample() {
  return (
    <div className="gh__sample" role="img" aria-label="כך זה נראה במשחק: שני פסים, שלי ושל הרפא">
      <span>אני</span>
      <i>
        <i style={{ width: '64%' }} />
      </i>
      <span>👻</span>
      <i>
        <i style={{ width: '47%' }} />
      </i>
    </div>
  );
}
/** The clock of a game alone, and under it the switch. */
export function GhostClock({ clock, on, race, onOpen }: { clock: string; on: boolean; race: boolean; onOpen(): void }) {
  return (
    <button className="gh-clock" aria-pressed={on} onClick={onOpen} aria-label={`זמן ${clock}. מרוץ רפאים ${on ? 'דולק' : 'כבוי'}`}>
      <span className="playbar__clock">{clock}</span>
      <small aria-hidden="true">👻 {!on ? 'מרוץ' : race ? 'דולק' : 'אין זמן'}</small>
    </button>
  );
}
/** On the day's screen: the same switch, on a line of its own. */
export function GhostRow() {
  const [open, setOpen] = useState(false), name = useGhostName();
  return (
    <>
      <button className="gh-row" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span aria-hidden="true">👻</span>
        <b>מרוץ רפאים</b>
        <bdi>{name}</bdi>
        <i aria-hidden="true">‹</i>
      </button>
      <GhostSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
