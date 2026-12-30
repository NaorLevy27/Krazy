import { DIFFICULTY_MULTIPLIER } from '@krazy/economy';
import { DIFFICULTIES, stageDifficulty, stageOf, STAGE_COUNT, STAGES_PER_LEVEL } from '@krazy/game-sdk';
import { IconBack, IconLock, IconStar } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { store } from '../app/store';
import { recordAt, recordText, topRecord, useRecords } from '../app/records';
import { MasteryStrip } from '../components/Mastery';
import { TabBar } from '../components/TabBar';
import { Tour } from '../components/Tour';
import { HelpButton } from '../components/HelpButton';
import { STAGES_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { stagePath } from '../session/stages';

/** Best rating (0–3 stars) per solved stage. */
async function stageRatings(gameId: string): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  for (const r of await store.results(gameId)) {
    const n = stageOf(r.seed);
    if (n === null || !r.result.solved) continue;
    const mult = DIFFICULTY_MULTIPLIER[stageDifficulty(n)];
    out.set(n, Math.max(out.get(n) ?? 0, r.rating ?? Math.round(r.stars / mult)));
  }
  return out;
}

export function Stages() {
  const { gameId = '' } = useParams();
  const navigate = useNavigate();
  const tour = useTour('stages');
  const records = useRecords(), top = topRecord(records, gameId);
  const game = registry.has(gameId) ? registry.get(gameId) : null;
  const [ratings, setRatings] = useState<Map<number, number> | null>(null);
  const current = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    void stageRatings(gameId).then(setRatings);
  }, [gameId]);

  /** "I know this game": every level is open from its first stage. */
  const [all, setAll] = useState(false);
  useEffect(() => {
    void store.seen(`skip:${gameId}`).then(setAll);
  }, [gameId]);
  // Each level is a path of its own. One stage solved in a level opens the next one too.
  const paths = useMemo(() => {
    const first = (d: number) => (d - 1) * STAGES_PER_LEVEL + 1;
    const solvedIn = (d: number) => Array.from({ length: STAGES_PER_LEVEL }, (_, i) => first(d) + i).filter((n) => ratings?.has(n));
    return DIFFICULTIES.map((d) => {
      const done = solvedIn(d);
      const open = d === 1 || all || done.length > 0 || solvedIn(d - 1).length > 0;
      let n = first(d);
      while (ratings?.has(n) && n < first(d) + STAGES_PER_LEVEL) n++;
      // The first one not yet solved; past the end when the level is finished.
      return { d, open, begun: done.length > 0, next: n, full: n === first(d) + STAGES_PER_LEVEL };
    });
  }, [ratings, all]);
  // Where the big button goes: on along the hardest level begun, and up when it is finished.
  const next = useMemo(() => {
    const at = paths.reduce((best, x, i) => (x.begun ? i : best), -1);
    const p = paths.slice(Math.max(0, at)).find((x) => !x.full) ?? paths.find((x) => !x.full);
    return p?.next ?? STAGE_COUNT;
  }, [paths]);

  useEffect(() => {
    current.current?.scrollIntoView({ block: 'center' });
  }, [ratings]);

  if (!game) return null;
  const open = (n: number) => void stagePath(game.meta.id, n).then((to) => navigate(to));
  const stars = [...(ratings?.values() ?? [])].reduce((a, b) => a + b, 0);

  return (
    <div className="page page--tabs stages">
      <header className="daily__top">
        <button className="icon-btn" onClick={() => navigate('/games/free')} aria-label="חזרה">
          <IconBack />
        </button>
        <div>
          <h1 className="daily__title">{game.meta.name}</h1>
          <p className="daily__date">
            {ratings?.size ?? 0} מתוך {STAGE_COUNT} שלבים · {stars} ⭐{top && <> · 🏁 {recordText(top.result)} ב{DIFFICULTY_LABEL[top.d]}</>}
          </p>
        </div>
        <span className="head-end">
          <HelpButton onClick={tour.start} />
          <button className="k-btn k-btn--primary stages__go" onClick={() => open(next)}>
            שלב {next}
          </button>
        </span>
      </header>
      <MasteryStrip game={gameId} />
      <div className="stages__list">
        {ratings && paths.some((x) => !x.open) && (
          <button className="stages__skip" onClick={() => (setAll(true), void store.markSeen(`skip:${gameId}`))}>
            מכירים את המשחק? <b>לפתוח את כל הרמות</b>
          </button>
        )}
        {DIFFICULTIES.map((d) => (
          <section key={d} className="stages__level">
            <h2 className="section__title">
              {DIFFICULTY_LABEL[d]} · {(d - 1) * STAGES_PER_LEVEL + 1}–{d * STAGES_PER_LEVEL}
              {recordAt(records, gameId, d) && <em className="level__best">🏁 {recordText(recordAt(records, gameId, d)!.result)}</em>}
            </h2>
            <div className="stages__grid">
              {Array.from({ length: STAGES_PER_LEVEL }, (_, i) => {
                const n = (d - 1) * STAGES_PER_LEVEL + i + 1;
                const rating = ratings?.get(n);
                const path = paths[d - 1]!;
                const locked = !ratings?.has(n) && (!path.open || n > path.next);
                return (
                  <button
                    key={n}
                    ref={n === next ? current : undefined}
                    className={`stage ${rating !== undefined ? 'is-done' : ''} ${n === next ? 'is-next' : ''} ${locked ? 'is-locked' : ''}`}
                    onClick={() => !locked && open(n)}
                    disabled={locked}
                    aria-label={locked ? `שלב ${n}, נעול` : `שלב ${n}`}
                  >
                    {locked ? <IconLock size={14} /> : <span className="stage__n">{n}</span>}
                    {rating !== undefined && (
                      <span className="stage__stars" aria-label={`${rating} כוכבים`}>
                        {[1, 2, 3].map((k) => (
                          <IconStar key={k} size={9} className={k <= rating ? 'on' : ''} />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <TabBar />
      <Tour open={tour.open} steps={STAGES_TOUR} onClose={tour.close} />
    </div>
  );
}
