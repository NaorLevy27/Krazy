import { spentFor } from './journey';
import { DAILY_BONUS, DAILY_BONUS_HARD } from './stars';

export interface EarnRecord {
  readonly seed: string;
  readonly gameId: string;
  readonly solved: boolean;
  readonly stars: number;
}

export interface PurchaseRecord {
  readonly id?: string;
  readonly itemId: string;
  readonly price: number;
  readonly at: number;
}

/** From this day on the harder three have a bonus of their own. Days before it keep what they gave. */
const HARD_FROM = '2026-12-31';
/**
 * What full days gave. Daily seeds look like "daily:YYYY-MM-DD:game:level". The calm three and the
 * harder three each pay, so a day can pay twice; three solved across both levels pay as calm.
 */
export function dailyBonus(records: readonly EarnRecord[], dailyGameCount: number, counts: (day: string, gameId: string) => boolean = () => true): number {
  const perDay = new Map<string, Record<'any' | 'calm' | 'hard', Set<string>>>();
  for (const r of records) {
    if (!r.solved || !r.seed.startsWith('daily:')) continue;
    const day = r.seed.split(':')[1]!;
    if (!counts(day, r.gameId)) continue;
    if (!perDay.has(day)) perDay.set(day, { any: new Set(), calm: new Set(), hard: new Set() });
    const at = perDay.get(day)!;
    at.any.add(r.gameId);
    (Number(r.seed.split(':')[3]) >= 3 ? at.hard : at.calm).add(r.gameId);
  }
  let stars = 0;
  for (const [day, { any, calm, hard }] of perDay) {
    const full = (ids: ReadonlySet<string>) => ids.size >= dailyGameCount;
    if (day < HARD_FROM) stars += full(any) ? DAILY_BONUS : 0;
    else stars += (full(hard) ? DAILY_BONUS_HARD : 0) + (full(calm) || (full(any) && !full(hard)) ? DAILY_BONUS : 0);
  }
  return stars;
}

export function earnedTotal(records: readonly EarnRecord[], dailyGameCount: number, counts?: (day: string, gameId: string) => boolean): number {
  return records.reduce((s, r) => s + r.stars, 0) + dailyBonus(records, dailyGameCount, counts);
}

/** Stars given outside puzzles, like a resident's thanks for a building they asked for. */
export interface BonusRecord {
  readonly stars: number;
}

export function balance(records: readonly EarnRecord[], purchases: readonly PurchaseRecord[], dailyGameCount: number, bonuses: readonly BonusRecord[] = [], counts?: (day: string, gameId: string) => boolean): number {
  return earnedTotal(records, dailyGameCount, counts) + bonuses.reduce((s, b) => s + b.stars, 0) - spentFor(purchases.map((p) => ({ id: p.id ?? p.itemId, price: p.price }))).reduce((s, p) => s + p.price, 0);
}
