import { readKrazyk, type Bought } from '@krazy/economy';
import { rpc, syncNow } from './account';
import { ServerError } from './api';

/** A friend's shelf: who is on it, and nothing about their coins. */
export const friendShelf = (friend: string) => rpc<Bought[]>('kz_shelf', { p_friend: friend });

export interface Gift {
  readonly id: string;
  readonly krazyk: string;
  readonly from: string;
  readonly name: string;
  readonly mine: boolean;
}
const WHY: Readonly<Record<string, string>> = { no_double: 'אין כפילות לתת כרגע. כדאי לנסות שוב עוד רגע', not_friends: 'מתנות עוברות רק בין חברים', too_many_gifts: 'עשר מתנות ביום. מחר אפשר עוד', offline: 'אין חיבור לאינטרנט. המתנה לא נשלחה' };
export async function giveKrazyk(friend: string, key: string): Promise<{ readonly ok: true; readonly id: string } | { readonly ok: false; readonly why: string }> {
  try {
    // The server looks for the double in the save, so the save goes first.
    await syncNow();
    const id = await rpc<string>('kz_gift', { p_friend: friend, p_krazyk: key });
    return { ok: true, id };
  } catch (e) {
    return { ok: false, why: WHY[e instanceof ServerError ? e.code : ''] ?? 'המתנה לא נשלחה. אפשר לנסות שוב' };
  }
}
/** Gifts of the last weeks, both ways: writing one down twice changes nothing. */
export async function recentGifts(): Promise<Gift[]> {
  return (await rpc<Gift[]>('kz_gifts')).filter((g) => readKrazyk(g.krazyk));
}
