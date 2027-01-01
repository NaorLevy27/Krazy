import { EVENT_COINS, EVENT_LEVEL, EVENT_TICKETS, eventId, GROUPS, weekOf } from '@krazy/economy';
import { createRng } from '@krazy/game-sdk';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { GameIcon } from '../components/GameIcon';

/** The three games on the stage in a week, of three different kinds: the same for everyone. */
export const onStage = (week: string): readonly string[] => {
  const rng = createRng(`event:${week}`);
  return rng.shuffle(GROUPS.map((g) => g.games.filter((x) => registry.has(x)))).filter((g) => g.length).slice(0, 3).map((g) => g[rng.int(0, g.length - 1)]!);
};
export function useEvent() {
  const { results, bonusIds } = useWallet(), week = weekOf(Date.now());
  return useMemo(() => {
    const games = onStage(week.key), done = games.filter((g) => results.some((r) => r.gameId === g && r.finishedAt >= week.start && r.result.solved && r.difficulty >= EVENT_LEVEL));
    return { id: eventId(week.key), games, done, ready: done.length === games.length && !bonusIds.has(eventId(week.key)), taken: bonusIds.has(eventId(week.key)), days: Math.max(1, Math.ceil((week.start + 7 * 86_400_000 - Date.now()) / 86_400_000)) };
  }, [results, bonusIds, week.key, week.start]);
}
/** What is on this week: three games to solve, and one prize for the three. */
export function StageSheet() {
  const navigate = useNavigate(), { present } = useWallet(), e = useEvent();
  return (
    <div className="evt">
      <h2>🎤 על הבמה השבוע</h2>
      <p>
        פותרים את שלושתם ברמת {DIFFICULTY_LABEL[EVENT_LEVEL]} ומעלה. {e.days === 1 ? 'נגמר היום' : `עוד ${e.days} ימים`}
      </p>
      <div>
        {e.games.map((g) => (
          <button key={g} className={e.done.includes(g) ? 'is-done' : ''} onClick={() => navigate(`/stages/${g}`)}>
            <GameIcon id={g} size={52} />
            <b>{registry.get(g).meta.name}</b>
            <small>{e.done.includes(g) ? '✓ נפתר' : 'לשחק'}</small>
          </button>
        ))}
      </div>
      <button className="k-btn k-btn--primary" disabled={!e.ready} onClick={() => void present(e.id, EVENT_COINS, EVENT_TICKETS, 'event').then((g) => g && sfx.reveal('epic'))}>
        {e.taken ? 'הפרס של השבוע אצלך ✓' : <>{e.ready ? 'לקחת' : `${e.done.length} מתוך ${e.games.length}`} · <Coins n={EVENT_COINS} /> ו־{EVENT_TICKETS} 🎟️</>}
      </button>
    </div>
  );
}
