import { autoPlace, claimId, questBoard, type QuestResult, type QuestStatus } from '@krazy/economy';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { registry } from './games';
import { useWallet } from './wallet';

/* When each quest opened, kept on this device (and in the backup with the other krazy.* keys). */
const KEY = 'krazy.quests';
const readStarted = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
};

export function useQuests() {
  const wallet = useWallet();
  const [started, setStarted] = useState(readStarted);
  const now = Date.now();
  const results = useMemo<QuestResult[]>(
    () =>
      wallet.results.map((r) => ({
        gameId: r.gameId,
        category: registry.get(r.gameId)?.meta.category ?? 'other',
        solved: r.result.solved,
        stars: r.stars ?? 0,
        difficulty: r.difficulty,
        at: r.finishedAt,
      })),
    [wallet.results],
  );
  const board = useMemo(() => questBoard(results, wallet.purchases, wallet.bonusIds, started, now), [results, wallet.purchases, wallet.bonusIds, started, Math.floor(now / 60_000)]);

  // A quest that just became visible starts counting from now.
  useEffect(() => {
    const fresh = board.filter((s) => s.quest.kind !== 'weekly' && started[s.quest.id] === undefined);
    if (!fresh.length) return;
    const next = { ...started };
    for (const s of fresh) next[s.quest.id] = Date.now();
    setStarted(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Storage off: counts restart next visit.
    }
  }, [board, started]);

  // The town's current project stands in the city as a building site, at the spot its gift
  // will take: fenced, then scaffolded, then half built, then ready, as its goals fill up.
  const site = useMemo<ProjectSite | null>(() => {
    const s = board.find((b) => b.quest.kind === 'project' && !b.claimed && b.quest.gift);
    if (!s) return null;
    const spot = autoPlace(wallet.layout, s.quest.gift!, wallet.open);
    if (!spot) return null;
    const share = s.progress.reduce((t, p) => t + Math.min(1, p.value / p.target), 0) / Math.max(1, s.progress.length);
    const stage = s.done ? 3 : share >= 2 / 3 ? 2 : share >= 1 / 3 ? 1 : 0;
    return { status: s, c: spot.c, r: spot.r, stage, share };
  }, [board, wallet.layout, wallet.open]);

  const claim = useCallback(
    async (s: QuestStatus) => {
      if (!s.done || s.claimed) return false;
      const paid = await wallet.claim(claimId(s.quest, Date.now()), s.quest.reward, 'quest');
      // A project's gift goes up on its own building site.
      const at = site && site.status.quest.id === s.quest.id ? { c: site.c, r: site.r } : undefined;
      if (paid && s.quest.gift) await wallet.grant(s.quest.gift, at);
      return paid;
    },
    [wallet, site],
  );

  const ready = board.filter((s) => s.done && !s.claimed).length;
  return { board, claim, ready, site };
}

export interface ProjectSite {
  readonly status: QuestStatus;
  readonly c: number;
  readonly r: number;
  /** 0 fenced plot, 1 scaffolding, 2 half built, 3 ready to open. */
  readonly stage: 0 | 1 | 2 | 3;
  readonly share: number;
}
