import { DOLL_TIER, LEAGUES, SKILL_DOLLS, storyDoll, STORY, type Doll } from '@krazy/economy';
import { formatClock } from '@krazy/ui';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { saveLook, type RoomCard } from '../app/room';
import { sfx } from '../app/sound';
import { Sheet } from '../components/Sheet';
import { DollPic, dollName, skillOf } from './DollPic';

const day = (at: number) => (at ? new Date(at).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const what = (d: Doll): string =>
  d.kind === 'game' ? `שליטה ב${registry.get(d.game!).meta.name}` : d.kind === 'story' ? `סיום פרק ${d.chapter! + 1} במסע, ״${STORY[d.chapter!]!.name}״` : d.kind === 'league' ? `ליגת ${LEAGUES[d.week!.league]!.name}, בשבוע של ${day(new Date(`${d.week!.key}T12:00`).getTime())}${d.week!.place && d.week!.of > 1 ? `. מקום ${d.week!.place} מתוך ${d.week!.of}` : ''}` : (skillOf(d)?.line(d.n) ?? '');
/** In the order the player gave; new ones first. */
export function inOrder(dolls: readonly Doll[], order: readonly string[]): readonly Doll[] {
  const at = new Map(order.map((id, i) => [id, i]));
  return [...dolls].sort((a, b) => (at.get(a.id) ?? -1) - (at.get(b.id) ?? -1) || b.at - a.at);
}

/** The shelf of dolls: what each stands for, when it was earned, and the record behind it. */
export function DollShelf({ room, mine }: { room: RoomCard; mine: boolean }) {
  const navigate = useNavigate();
  const list = useMemo(() => inOrder(room.dolls, room.look.order), [room.dolls, room.look.order]);
  const [open, setOpen] = useState<Doll | null>(null);
  /** Putting them in order: the one picked up. */
  const [sorting, setSorting] = useState(false), [held, setHeld] = useState<string | null>(null);
  const tap = (d: Doll) => {
    if (!sorting) return setOpen(d);
    sfx.tap();
    if (!held) return setHeld(d.id);
    const ids = list.map((x) => x.id), a = ids.indexOf(held), b = ids.indexOf(d.id);
    [ids[a], ids[b]] = [ids[b]!, ids[a]!];
    saveLook({ order: ids });
    setHeld(null);
  };
  const empty = Math.max(0, Math.ceil((list.length + 1) / 4) * 4 - list.length), best = open?.game ? room.machines.find((m) => m.game === open.game)?.best : null;
  // What is nearest, so an empty place says something.
  const soon = SKILL_DOLLS.filter((s) => !room.dolls.some((d) => d.skill === s.id)).slice(0, 1);
  return (
    <div className="dolls">
      <header>
        <h2>בובות הישגים</h2>
        <small>{list.length ? `${list.length} על המדף. אי אפשר לקנות אף אחת` : 'כל בובה מגיעה על משהו שעשית'}</small>
        {mine && list.length > 1 && (
          <button aria-pressed={sorting} onClick={() => (setSorting(!sorting), setHeld(null))}>
            {sorting ? '✓ סיימתי' : '↔ לסדר'}
          </button>
        )}
      </header>
      {sorting && <p>{held ? 'עכשיו נוגעים במקום החדש שלה' : 'נוגעים בבובה, ואז במקום החדש שלה'}</p>}
      <div className="dolls__shelf">
        {list.map((d) => (
          <button key={d.id} className={held === d.id ? 'is-held' : ''} onClick={() => tap(d)} aria-label={`${dollName(d)}, ${d.kind === 'story' ? 'בובת מסע' : `בובה ${DOLL_TIER[d.tier]}`}`}>
            <DollPic d={d} />
            <b>{dollName(d)}</b>
          </button>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <span key={i} className="dolls__free">
            {mine && i === 0 && soon[0] ? (
              <small>
                {soon[0].icon} {soon[0].line(soon[0].at[0])}
              </small>
            ) : null}
          </span>
        ))}
      </div>
      <Sheet open={open !== null} onClose={() => setOpen(null)} label="בובה">
        {open && (
          <div className="dolls__one">
            <DollPic d={open} size={132} />
            <h2>{dollName(open)}</h2>
            <p className="dolls__tier">{open.kind === 'league' ? 'בובת ליגה, אחת לכל חודש' : open.kind === 'story' ? `${storyDoll(open.chapter!).name} · בובת מסע` : `דרגה: ${DOLL_TIER[open.tier]}`}</p>
            <p>{what(open)}</p>
            <dl>
              {open.at > 0 && (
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
              {mine && open.next !== null && (
                <div>
                  <dt>לדרגה הבאה</dt>
                  <dd>
                    <bdi dir="ltr">
                      {open.n}/{open.next}
                    </bdi>
                  </dd>
                </div>
              )}
            </dl>
            {mine && open.game && (
              <button className="k-btn k-btn--primary" onClick={() => navigate(`/stages/${open.game}`)}>
                לשחק {dollName(open)}
              </button>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}
