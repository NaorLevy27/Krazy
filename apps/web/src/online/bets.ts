import { useSyncExternalStore } from 'react';
import { online, rpc } from './account';

/* A friendly bet of arcade coins on a match: off unless a player turned it on, and only when both said yes. */
export const BETS = [200, 500, 1_000] as const;
export interface Bet {
  readonly duel: string;
  readonly amount: number;
  readonly taken: boolean;
}
let all: readonly Bet[] = [];
const heard = new Set<() => void>();
export async function refreshBets(): Promise<void> {
  if (!online().session) return;
  // A server that doesn't know bets yet, or no network: then there are none.
  const now = await rpc<readonly Bet[]>('kz_bets', {}).catch(() => all);
  if (JSON.stringify(now) === JSON.stringify(all)) return;
  all = now;
  heard.forEach((f) => f());
}
export const offerBet = (duel: string, amount: number) => rpc<void>('kz_bet', { p_duel: duel, p_amount: amount }).then(refreshBets);
export const takeBet = (duel: string) => rpc<void>('kz_bet_take', { p_duel: duel }).then(refreshBets);
export const useBets = (): readonly Bet[] =>
  useSyncExternalStore(
    (f) => (heard.add(f), () => heard.delete(f)),
    () => all,
  );
export const betItem = (duel: string) => `bet:${duel}`;
