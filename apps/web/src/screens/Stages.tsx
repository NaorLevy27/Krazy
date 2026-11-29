import { DIFFICULTY_MULTIPLIER } from '@krazy/economy';
import { DIFFICULTIES, stageDifficulty, stageOf, stageSeed, STAGE_COUNT, STAGES_PER_LEVEL } from '@krazy/game-sdk';
import { IconBack, IconLock, IconStar } from '@krazy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { store } from '../app/store';
import { TabBar } from '../components/TabBar';
import { Tour } from '../components/Tour';
import { HelpButton } from '../components/HelpButton';
import { STAGES_TOUR } from '../app/tours';
import { useTour } from '../app/useTour';
import { playPath } from '../session/challenge';

/** Best rating (0–3 stars) per solved stage. */
async function stageRatings(gameId: string): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  for (const r of await store.results(gameId)) {
    const n = stageOf(r.seed);
    if (n === null || !r.result.solved) continue;
    const mult = DIFFICULTY_MULTIPLIER[stageDifficulty(n)];
    out.set(n, Math.max(out.get(n) ?? 0, Math.round(r.stars / mult)));
  }
  return out;
}

export function Stages() {
  const { gameId = '' } = useParams();
  const navigate = useNavigate();
  const tour = useTour('stages');
  const game = registry.has(gameId) ? registry.get(gameId) : null;
  const [ratings, setRatings] = useState<Map<number, number> | null>(null);
  const current = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    void stageRatings(gameId).then(setRatings);
  }, [gameId]);

  // The next stage to play: the first one not yet solved.
  const next = useMemo(() => {
    if (!ratings) return 1;
    let n = 1;
    while (ratings.has(n) && n < STAGE_COUNT) n++;
    return n;
  }, [ratings]);

  useEffect(() => {
    current.current?.scrollIntoView({ block: 'center' });
  }, [ratings]);

  if (!game) return null;
  const open = (n: number) => navigate(playPath(game.meta.id, stageSeed(game.meta.id, n), stageDifficulty(n)));
  const stars = [...(ratings?.values() ?? [])].reduce((a, b) => a + b, 0);

  return (
    <div className="page page--tabs stages">
      <header className="daily__top">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <div>
          <h1 className="daily__title">{game.meta.name}</h1>
          <p className="daily__date">
            {ratings?.size ?? 0} מתוך {STAGE_COUNT} שלבים · {stars} כוכבים
          </p>
        </div>
        <span className="head-end">
          <HelpButton onClick={tour.start} />
          <button className="k-btn k-btn--primary stages__go" onClick={() => open(next)}>
            שלב {next}
          </button>
        </span>
      </header>
      <div className="stages__list">
        {DIFFICULTIES.map((d) => (
          <section key={d} className="stages__level">
            <h2 className="section__title">
              {DIFFICULTY_LABEL[d]} · {(d - 1) * STAGES_PER_LEVEL + 1}–{d === 5 ? STAGE_COUNT : d * STAGES_PER_LEVEL}
            </h2>
            <div className="stages__grid">
              {Array.from({ length: d === 5 ? Math.min(STAGE_COUNT - 4 * STAGES_PER_LEVEL, Math.max(next - 4 * STAGES_PER_LEVEL + 60, STAGES_PER_LEVEL)) : STAGES_PER_LEVEL }, (_, i) => {
                const n = (d - 1) * STAGES_PER_LEVEL + i + 1;
                const rating = ratings?.get(n);
                const locked = n > next;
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
