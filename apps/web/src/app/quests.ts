import { autoPlace, claimId, questBoard, type QuestResult, type QuestStatus } from '@krazy/economy';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { registry } from './games';
import { useWallet } from './wallet';

/* When each quest opened, kept on this device (and in the backup with the other krazy.* keys). */
const KEY = 'krazy.quests';
const readStarted = (): Record<string, number> => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? (saved as Record<string, number>) : {};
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
    // The first step of a chain counts everything solved so far; later steps start when they open.
    for (const s of fresh) next[s.quest.id] = s.quest.kind === 'milestone' && !s.quest.after ? 0 : Date.now();
    setStarted(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Storage off: counts restart next visit.
    }
  }, [board, started]);

  const claim = useCallback(
    async (s: QuestStatus) => {
      if (!s.done || s.claimed) return false;
      const paid = await wallet.claim(claimId(s.quest, Date.now()), s.quest.reward, 'quest');
      // A gift goes up in the city on the nearest free spot (or waits in storage).
      if (paid && s.quest.gift) await wallet.grant(s.quest.gift, autoPlace(wallet.layout, s.quest.gift, wallet.open) ?? undefined);
      return paid;
    },
    [wallet],
  );

  const ready = board.filter((s) => s.done && !s.claimed).length;
  return { board, claim, ready };
}
