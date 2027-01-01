import { readKrazyk, wearById } from '@krazy/economy';

/** One thing that was given, in the player's own library of gifts. */
export interface Present {
  readonly id: string;
  readonly at: number;
  readonly from: 'friend' | 'prize';
  /** A friend's gift id, to find the name by. */
  readonly gift?: string;
  readonly why: string;
  readonly krazyks: readonly string[];
  readonly wear: readonly string[];
  readonly tickets: number;
  readonly dust: number;
  readonly coins: number;
}
const WHY: Readonly<Record<string, string>> = { tour: 'קרייזי פס', story: 'המסע', drop: 'טיפת חריפות', pal: 'מהמלווה', event: 'הבמה של השבוע', secret: 'הפריט הסודי', fun: 'מכונה באולם', heat: 'רמה חדשה', mastery: 'דרגה במשחק', achievement: 'הישג' };
/** Won in a match or handed back: not a gift. */
const NOT = new Set(['duel', 'refund', 'claw']);

interface Thing { readonly id?: string; readonly itemId: string; readonly at: number }
interface Given { readonly id: string; readonly stars: number; readonly coins?: number; readonly at: number; readonly reason: string }
/** Everything received, the newest first, worked out from what the save already holds. */
export function presents(purchases: readonly Thing[], bonuses: readonly Given[], coinsPerStar: number): Present[] {
  const out: Present[] = [], byId = new Map(purchases.map((p) => [p.id ?? p.itemId, p] as const)), wearAt = new Map<number, string[]>();
  for (const p of purchases) {
    if (p.itemId.startsWith('got:')) {
      const at = p.itemId.lastIndexOf(':'), key = p.itemId.slice(4, at);
      if (readKrazyk(key)) out.push({ id: p.itemId, at: p.at, from: 'friend', gift: p.itemId.slice(at + 1), why: 'מחבר', krazyks: [key], wear: [], tickets: 0, dust: 0, coins: 0 });
    }
    const w = /^wear:(.+)$/.exec(p.itemId)?.[1];
    if (w && wearById(w)) wearAt.set(p.at, [...(wearAt.get(p.at) ?? []), w]);
  }
  for (const b of bonuses) {
    if (NOT.has(b.reason)) continue;
    const count = (mark: string) => Number(byId.get(`${b.id}:${mark}`)?.itemId.split(':').pop() ?? 0) || 0, k = byId.get(`${b.id}:k`)?.itemId.replace(/^krazyk:/, '');
    // Several may be given in one instant: a piece belongs to one of them only.
    const wear = wearAt.get(b.at) ?? [];
    wearAt.delete(b.at);
    out.push({ id: b.id, at: b.at, from: 'prize', why: WHY[b.reason] ?? 'מתנה', krazyks: k && readKrazyk(k) ? [k] : [], wear, tickets: count('t'), dust: count('d'), coins: b.coins ?? b.stars * coinsPerStar });
  }
  return out.sort((a, b) => b.at - a.at);
}
/** Something to look at, and not only coins. */
export const isThing = (p: Present) => p.krazyks.length + p.wear.length > 0;
