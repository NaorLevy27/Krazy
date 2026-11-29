import { DAILY_BONUS } from './stars';

export interface EarnRecord {
  readonly seed: string;
  readonly gameId: string;
  readonly solved: boolean;
  readonly stars: number;
}

export interface PurchaseRecord {
  readonly itemId: string;
  readonly price: number;
  readonly at: number;
}

/** Days where every daily puzzle was solved. Daily seeds look like "daily:YYYY-MM-DD:game:level". */
export function dailyBonus(records: readonly EarnRecord[], dailyGameCount: number): number {
  const perDay = new Map<string, Set<string>>();
  for (const r of records) {
    if (!r.solved || !r.seed.startsWith('daily:')) continue;
    const day = r.seed.split(':')[1]!;
    if (!perDay.has(day)) perDay.set(day, new Set());
    perDay.get(day)!.add(r.gameId);
  }
  let days = 0;
  perDay.forEach((ids) => ids.size >= dailyGameCount && days++);
  return days * DAILY_BONUS;
}

export function earnedTotal(records: readonly EarnRecord[], dailyGameCount: number): number {
  return records.reduce((s, r) => s + r.stars, 0) + dailyBonus(records, dailyGameCount);
}

/** Stars given outside puzzles, like a resident's thanks for a building they asked for. */
export interface BonusRecord {
  readonly stars: number;
}

export function balance(records: readonly EarnRecord[], purchases: readonly PurchaseRecord[], dailyGameCount: number, bonuses: readonly BonusRecord[] = []): number {
  return earnedTotal(records, dailyGameCount) + bonuses.reduce((s, b) => s + b.stars, 0) - purchases.reduce((s, p) => s + p.price, 0);
}
