import { rpc } from './account';

/** A character that a friend sent, from before they left the game. */
export interface Gift {
  readonly id: string;
  /** "s1:3" */
  readonly krazyk: string;
  readonly mine: boolean;
}
export const recentGifts = () => rpc<Gift[]>('kz_gifts');
