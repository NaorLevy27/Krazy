import { wearById } from '@krazy/economy';

/** One thing that was given, in the player's own library of gifts. */
export interface Present {
  readonly id: string;
  readonly at: number;
  readonly why: string;
  readonly wear: readonly string[];
  readonly tickets: number;
  readonly coins: number;
}
const WHY: Readonly<Record<string, string>> = { tour: 'קרייזי פס', story: 'המסע', drop: 'טיפת חריפות', pal: 'מתנה', farewell: 'מתנת פרידה', event: 'הבמה של השבוע', secret: 'הפריט הסודי', fun: 'מכונה באולם', heat: 'רמה חדשה', mastery: 'דרגה במשחק', achievement: 'הישג' };
/** Won in a match or handed back: not a gift. */
const NOT = new Set(['duel', 'refund', 'claw']);
/** These never come with a piece: one given in the same instant belongs to another. */
const BARE = new Set(['mastery', 'heat', 'achievement', 'pal', 'event']);

interface Thing { readonly id?: string; readonly itemId: string; readonly at: number }
interface Given { readonly id: string; readonly stars: number; readonly coins?: number; readonly at: number; readonly reason: string }
/** Everything received, the newest first, worked out from what the save already holds. */
export function presents(purchases: readonly Thing[], bonuses: readonly Given[], coinsPerStar: number): Present[] {
  const out: Present[] = [], byId = new Map(purchases.map((p) => [p.id ?? p.itemId, p] as const)), wearAt = new Map<number, string[]>();
  for (const p of purchases) {
    const w = /^wear:(.+)$/.exec(p.itemId)?.[1];
    if (w && wearById(w)) wearAt.set(p.at, [...(wearAt.get(p.at) ?? []), w]);
  }
  for (const b of bonuses) {
    if (NOT.has(b.reason)) continue;
    const count = (mark: string) => Number(byId.get(`${b.id}:${mark}`)?.itemId.split(':').pop() ?? 0) || 0;
    // Several may be given in one instant: a piece belongs to one of them only.
    const wear = BARE.has(b.reason) ? [] : (wearAt.get(b.at) ?? []);
    if (wear.length) wearAt.delete(b.at);
    out.push({ id: b.id, at: b.at, why: WHY[b.reason] ?? 'מתנה', wear, tickets: count('t'), coins: b.coins ?? b.stars * coinsPerStar });
  }
  return out.sort((a, b) => b.at - a.at);
}
/** Something to look at, and not only coins. */
export const isThing = (p: Present) => p.wear.length > 0;
