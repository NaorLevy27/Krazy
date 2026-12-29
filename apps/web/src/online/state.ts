import type { Duel } from './account';
import { canPlay, RING_MS } from './duel';

/** The one word for where a game with a friend stands, the same on every screen. */
export type GameState = 'asked' | 'waiting' | 'ready' | 'playing' | 'done' | 'expired' | 'declined';
export const STATE_LINE: Readonly<Record<GameState, string>> = {
  asked: 'מחכה לתשובה שלך',
  waiting: 'ממתין לאישור',
  ready: 'מחכים לך בחדר',
  playing: 'משחקים עכשיו',
  done: 'הסתיים',
  expired: 'פג תוקף',
  declined: 'לא התאים',
};
export function stateOf(d: Duel, me: string, now: number): { state: GameState; open: boolean; past: boolean } {
  const state: GameState =
    d.status === 'playing'
      ? 'playing'
      : d.status === 'done'
        ? 'done'
        : d.status === 'declined'
          ? 'declined'
          : d.status === 'cancelled' || now > Date.parse(d.acceptedAt ?? d.createdAt) + RING_MS
            ? 'expired'
            : !d.mine && !d.acceptedAt
              ? 'asked'
              : d.mine && !d.acceptedAt
                ? 'waiting'
                : 'ready';
  const known = canPlay(d);
  // A match nobody played is not a result: nothing to look back at.
  const empty = state === 'done' && !d.winner && !Object.values(d.players).some((p) => p.rounds?.length || p.score) && !d.gameId.startsWith('table-');
  return { state, open: known && (state === 'asked' || state === 'waiting' || state === 'ready' || state === 'playing'), past: known && !empty && Boolean(me) && (state === 'done' || state === 'expired' || state === 'declined') };
}
