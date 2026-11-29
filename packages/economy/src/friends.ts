import { QUESTS, type Quest } from './quests';

/*
 * Friendship with the town's five regulars grows with every task of theirs she finishes.
 * It never fades and nothing is lost by staying away: each stage, once reached, stays, and
 * pays a small thank-you once.
 */

export type FriendId = Quest['npc'];

export interface FriendStage {
  readonly name: string;
  /** Tasks of theirs finished to reach it. */
  readonly at: number;
  /** A one-off thank-you in stars, paid when the stage is reached. */
  readonly gift: number;
}

export const FRIEND_STAGES: readonly FriendStage[] = [
  { name: 'מכרים חדשים', at: 0, gift: 0 },
  { name: 'שכנים טובים', at: 1, gift: 5 },
  { name: 'חברים', at: 3, gift: 10 },
  { name: 'חברים קרובים', at: 5, gift: 20 },
  { name: 'חברים לחיים', at: 8, gift: 30 },
];

export const friendBonusId = (npc: FriendId, stage: number) => `friend:${npc}:${stage}`;

const byId = new Map(QUESTS.map((q) => [q.id, q]));

/** Tasks of this resident she has claimed (weekly ones count each week). */
export function friendPoints(npc: FriendId, bonusIds: ReadonlySet<string>): number {
  let n = 0;
  for (const id of bonusIds) {
    if (!id.startsWith('quest:')) continue;
    const q = byId.get(id.split(':')[1]!);
    if (q?.npc === npc) n++;
  }
  return n;
}

export interface Friendship {
  readonly points: number;
  readonly stage: number;
  readonly next: FriendStage | null;
  /** Share of the way to the next stage, 0–1. */
  readonly progress: number;
}

export function friendship(npc: FriendId, bonusIds: ReadonlySet<string>): Friendship {
  const points = friendPoints(npc, bonusIds);
  let stage = 0;
  FRIEND_STAGES.forEach((s, i) => points >= s.at && (stage = i));
  const next = FRIEND_STAGES[stage + 1] ?? null;
  const from = FRIEND_STAGES[stage]!.at;
  return { points, stage, next, progress: next ? (points - from) / (next.at - from) : 1 };
}
