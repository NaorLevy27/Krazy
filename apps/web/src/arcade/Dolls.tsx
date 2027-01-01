import { DOLL_TIER, GROUPS, LEAGUES, MASTERY, SET_DOLL_AT, setById, SKILL_DOLLS, storyDoll, STORY, type Doll } from '@krazy/economy';
import { formatClock } from '@krazy/ui';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { saveLook, useMissing, type RoomCard } from '../app/room';
import { sfx } from '../app/sound';
import { Sheet } from '../components/Sheet';
import { SEASON_PRIZES } from '../online/party';
import { serialText, useSerials } from '../online/serials';
import { DollPic, dollName, skillOf } from './DollPic';

/** What the shelf is called, wherever it is spoken of. */
export const DOLLS_NAME = 'מדף הבובות';
const day = (at: number) => (at ? new Date(at).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const monthOf = (d: Doll) => new Date(`${d.week!.key}T12:00`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
const ofSet = (d: Doll, n: number) => `${n} פתרונות ברמת מאתגר ומעלה, במשחקי ${GROUPS.find((g) => g.id === setById(d.set!)!.group)!.name}`;
/** What it was earned for. */
const what = (d: Doll): string =>
  d.kind === 'set' ? ofSet(d, d.n) : d.kind === 'season' ? `גביע ${SEASON_PRIZES[d.tier - 1]!.cup} בעונת הדירוג של ${monthOf(d)}` : d.kind === 'game' ? `שליטה ב${registry.get(d.game!).meta.name}` : d.kind === 'story' ? `סיום פרק ${d.chapter! + 1} במסע, ״${STORY[d.chapter!]!.name}״` : d.kind === 'league' ? `ליגת ${LEAGUES[d.week!.league]!.name}, בשבוע של ${day(new Date(`${d.week!.key}T12:00`).getTime())}${d.week!.place && d.week!.of > 1 ? `. מקום ${d.week!.place} מתוך ${d.week!.of}` : ''}` : (skillOf(d)?.line(d.n) ?? '');
/** What it asks for, while it is still to earn. */
const ask = (d: Doll): string =>
  d.kind === 'set' ? ofSet(d, d.next ?? 1) : d.kind === 'game' ? `לאסוף ${MASTERY[0]!.at} ⭐ ב${registry.get(d.game!).meta.name}` : d.kind === 'story' ? `לסיים את כל התחנות בפרק ${d.chapter! + 1} במסע, ״${STORY[d.chapter!]!.name}״` : d.kind === 'league' ? `להגיע החודש לליגת ${LEAGUES[1]!.name}, או לסיים שבוע במקום הראשון מבין שלושה חברים ומעלה` : (skillOf(d)?.line(d.next ?? 1) ?? '');
/** The four looks of a doll and what each takes, for those that have them. */
const steps = (d: Doll): readonly number[] => (d.kind === 'game' ? MASTERY.map((m) => m.at) : d.kind === 'set' ? SET_DOLL_AT : (skillOf(d)?.at ?? []));
const door = (d: Doll): readonly [string, string] =>
  d.kind === 'set' ? ['לסט', '/arcade/sets'] : d.kind === 'game' ? [`לשחק ${registry.get(d.game!).meta.name}`, `/stages/${d.game}`] : d.kind === 'story' ? ['למסע', '/story'] : d.kind === 'season' ? ['למדורג', '/find/ranked'] : d.kind === 'league' ? ['לליגה', '/friends'] : d.skill === 'daily' ? ['לאתגר היומי', '/daily'] : d.skill === 'duel' ? ['לשחק עם חבר', '/together'] : ['לכל המשחקים', '/games/free'];
/** In the order the player gave; new ones first. */
export function inOrder(dolls: readonly Doll[], order: readonly string[]): readonly Doll[] {
  const at = new Map(order.map((id, i) => [id, i]));
  return [...dolls].sort((a, b) => (at.get(a.id) ?? -1) - (at.get(b.id) ?? -1) || b.at - a.at);
}
/** The first ones, for a small shelf. Whoever already walks beside the player isn't there twice. */
export function firstDolls(dolls: readonly Doll[], order: readonly string[], buddy?: { readonly series: string; readonly i: number } | null, n = 3): readonly Doll[] {
  const twin = (d: Doll) => {
    if (d.kind !== 'story' || !buddy) return false;
    const s = storyDoll(d.chapter!);
    return s.series === buddy.series && s.i === buddy.i;
  };
  return inOrder(dolls, order).filter((d) => !twin(d)).slice(0, n);
}
const KINDS = [['all', 'הכול'], ['game', 'משחקים'], ['story', 'מסע'], ['set', 'סטים'], ['league', 'ליגה'], ['season', 'עונות'], ['skill', 'אתגרים']] as const;

/** The shelf of dolls: every one there is, what it stands for, and when it was earned or what it still takes. */
export function DollShelf({ room, mine }: { room: RoomCard; mine: boolean }) {
  const navigate = useNavigate(), missing = useMissing();
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>('all');
  const list = useMemo(() => inOrder(room.dolls, room.look.order).filter((d) => kind === 'all' || d.kind === kind), [room.dolls, room.look.order, kind]);
  const still = mine ? missing.filter((d) => kind === 'all' || d.kind === kind) : [];
  const [open, setOpen] = useState<Doll | null>(null), serials = useSerials();
  /** Putting them in order: the one picked up. */
  const [sorting, setSorting] = useState(false), [held, setHeld] = useState<string | null>(null);
  const tap = (d: Doll) => {
    if (!sorting) return setOpen(d);
    sfx.tap();
    if (!held) return setHeld(d.id);
    // Within all of them, so that sorting one kind leaves the others where they were.
    const ids = inOrder(room.dolls, room.look.order).map((x) => x.id), a = ids.indexOf(held), b = ids.indexOf(d.id);
    [ids[a], ids[b]] = [ids[b]!, ids[a]!];
    saveLook({ order: ids });
    setHeld(null);
  };
  const empty = (4 - ((list.length + (sorting ? 0 : still.length)) % 4)) % 4, best = open?.game ? room.machines.find((m) => m.game === open.game)?.best : null;
  const label = (d: Doll) => `${dollName(d)}, ${!d.tier ? 'עוד לא הושגה' : d.kind === 'story' ? 'בובת מסע' : `בובה ${DOLL_TIER[d.tier]}`}`;
  return (
    <div className="dolls">
      <header>
        <h2>{mine ? DOLLS_NAME : `${DOLLS_NAME} של ${room.name || 'חבר'}`}</h2>
        <small>{mine ? `${room.dolls.length} מתוך ${room.dolls.length + missing.length}. כל בובה על הישג, ואי אפשר לקנות` : room.dolls.length ? `${room.dolls.length} בובות, כל אחת על הישג` : 'עוד אין כאן בובות'}</small>
        {mine && room.dolls.length > 1 && (
          <button aria-pressed={sorting} onClick={() => (setSorting(!sorting), setHeld(null))}>
            {sorting ? '✓ סיימתי' : '↔ לסדר'}
          </button>
        )}
      </header>
      <div className="dolls__kinds" role="tablist" aria-label="איזה בובות">
        {KINDS.map(([id, name]) => (
          <button key={id} role="tab" aria-selected={kind === id} onClick={() => setKind(id)}>
            {name}
          </button>
        ))}
      </div>
      {sorting && <p>{held ? 'עכשיו נוגעים במקום החדש שלה' : 'נוגעים בבובה, ואז במקום החדש שלה'}</p>}
      <div className="dolls__shelf">
        {list.map((d) => (
          <button key={d.id} className={held === d.id ? 'is-held' : ''} onClick={() => tap(d)} aria-label={label(d)}>
            <DollPic d={d} />
            <b>{dollName(d)}</b>
          </button>
        ))}
        {!sorting &&
          still.map((d) => (
            <button key={d.id} className="is-locked" onClick={() => setOpen(d)} aria-label={label(d)}>
              <DollPic d={d} />
              <b>{dollName(d)}</b>
              {d.next !== null && <small dir="ltr">{`${d.n}/${d.next}`}</small>}
            </button>
          ))}
        {Array.from({ length: empty }, (_, i) => (
          <span key={i} />
        ))}
      </div>
      <Sheet open={open !== null} onClose={() => setOpen(null)} label="בובה">
        {open && (
          <div className="dolls__one">
            <span className={open.tier ? '' : 'is-locked'}>
              <DollPic d={open} size={132} />
            </span>
            <h2>{dollName(open)}</h2>
            <p className="dolls__tier">{!open.tier ? '🔒 עוד לא הושגה' : open.kind === 'season' ? 'גביע עונה, על הדירוג באונליין' : open.kind === 'league' ? 'בובת ליגה, אחת לכל חודש' : open.kind === 'story' ? `${storyDoll(open.chapter!).name} · בובת מסע` : `דרגה: ${DOLL_TIER[open.tier]}`}</p>
            <p>{open.tier ? what(open) : ask(open)}</p>
            {open.next !== null && mine && (
              <div className="dolls__way" role="img" aria-label={`${open.n} מתוך ${open.next}`}>
                <i style={{ width: `${Math.min(100, (open.n / open.next) * 100)}%` }} />
                <b dir="ltr">{`${open.n}/${open.next}`}</b>
              </div>
            )}
            {steps(open).length > 0 && (
              <ol className="dolls__steps" aria-label="הדרגות">
                {steps(open).map((n, i) => (
                  <li key={n} className={open.tier > i ? 'is-on' : ''}>
                    {DOLL_TIER[i + 1]}
                    <b>{n}</b>
                  </li>
                ))}
              </ol>
            )}
            <dl>
              {mine && open.tier > 0 && serials[open.id] && (
                <div>
                  <dt>מספר סידורי</dt>
                  <dd>{serialText(serials[open.id]!).replace('מס׳ ', '#')}</dd>
                </div>
              )}
              {open.tier > 0 && open.at > 0 && (
                <div>
                  <dt>הושגה</dt>
                  <dd>{day(open.at)}</dd>
                </div>
              )}
              {best && (
                <div>
                  <dt>שיא</dt>
                  <dd>
                    <bdi dir="ltr">{formatClock(best.ms)}</bdi> · {DIFFICULTY_LABEL[best.d as 1]}
                  </dd>
                </div>
              )}
            </dl>
            {mine && (
              <button className="k-btn k-btn--primary" onClick={() => navigate(door(open)[1])}>
                {door(open)[0]}
              </button>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}
