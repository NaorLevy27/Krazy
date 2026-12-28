import { goalText, itemById, type GoalProgress, type QuestKind } from '@krazy/economy';
import { IconBack, IconStar, IsoThumb } from '@krazy/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuests } from '../app/quests';
import { gx } from '../app/settings';
import { WalletStars } from '../components/WalletStars';
import { NPCS } from '../world/npcs';

const SECTIONS: readonly { kind: QuestKind; title: string; note: string }[] = [
  { kind: 'project', title: 'פרויקט העיר', note: 'הפרויקט של מאיה, סגנית ראש העיר. כשהוא נגמר מגיע הבא.' },
  { kind: 'milestone', title: 'אבני דרך', note: 'רק פאזלים, בלי לקנות כלום. כל שלב פותח את הבא.' },
  { kind: 'weekly', title: 'השבוע', note: 'מתחדש בכל יום שני. שבוע שמפספסים הוא סתם שבוע חדש.' },
];

/** Straight to what the first unfinished goal asks for: the game's stages, the category, or the city. */
function whereTo(progress: readonly GoalProgress[]): string {
  const goal = (progress.find((p) => p.value < p.target) ?? progress[0])?.goal;
  if (goal?.type === 'solve' && goal.games?.length === 1) return `/stages/${goal.games[0]}`;
  if (goal?.type === 'solve' && goal.games?.includes('crossword')) return '/stages/crossword';
  if (goal?.type === 'solve' && goal.category) return `/games/casual?cat=${goal.category}`;
  if (goal?.type === 'decorate' || goal?.type === 'upgrade') return '/world';
  return '/games/casual';
}

/** Quests: what the town's people would love, and every one of them is solved in the puzzles. */
export function Quests() {
  const navigate = useNavigate();
  const { board, claim } = useQuests();
  const [paid, setPaid] = useState<string | null>(null);

  return (
    <div className="page venue">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <h1 className="shop__title">משימות</h1>
        <WalletStars />
      </header>
      {paid && <p className="quest__paid">{paid}</p>}
      {SECTIONS.map((sec) => {
        const list = board.filter((s) => s.quest.kind === sec.kind);
        if (!list.length) return null;
        return (
          <section key={sec.kind} className="quest__sec">
            <h3 className="shop-kind__name">{sec.title}</h3>
            <small className="quest__note">{sec.note}</small>
            {list.map((s) => {
              const npc = NPCS[s.quest.npc];
              const gift = s.quest.gift ? itemById(s.quest.gift) : undefined;
              return (
                <article key={s.quest.id} className={`quest ${s.done ? 'is-done' : ''} ${s.claimed ? 'is-claimed' : ''}`}>
                  <header>
                    <span className="npc-line__face" style={{ background: npc.color }} aria-hidden="true">
                      {npc.emoji}
                    </span>
                    <div>
                      <small>
                        {npc.name}, {npc.role}
                      </small>
                      <b>{s.quest.title}</b>
                    </div>
                  </header>
                  <ul>
                    {s.progress.map((p, i) => (
                      <li key={i}>
                        <span>{gx(goalText(p.goal))}</span>
                        <span className="quest__bar">
                          <span style={{ width: `${Math.round((p.value / p.target) * 100)}%` }} />
                        </span>
                        <small>
                          {p.value}/{p.target}
                        </small>
                      </li>
                    ))}
                  </ul>
                  <footer>
                    <span className="quest__reward">
                      <IconStar size={13} /> {s.quest.reward}
                      {gift && (
                        <>
                          {' '}
                          + <IsoThumb id={gift.id} size={26} /> {gift.name}
                        </>
                      )}
                    </span>
                    {s.claimed ? (
                      <small className="cols__claimed">נאסף ✓</small>
                    ) : s.done ? (
                      <button
                        className="bcard__visit quest__claim"
                        onClick={() =>
                          void claim(s).then((ok) => ok && setPaid(`${npc.name}: תודה! ${s.quest.reward} ★${gift ? ` ו${gift.name} מחכים בארגז הקישוטים` : ' נוספו'}`))
                        }
                      >
                        לאסוף
                      </button>
                    ) : (
                      <button className="quest__go" onClick={() => navigate(whereTo(s.progress))}>
                        {whereTo(s.progress) === '/world' ? 'לעיר' : 'לפאזלים'} ←
                      </button>
                    )}
                  </footer>
                </article>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
