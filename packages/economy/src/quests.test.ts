import { describe, expect, it } from 'vitest';
import { claimId, QUESTS, questBoard, weekOf } from './quests';

const r = (gameId: string, at: number, extra: Partial<{ category: string; stars: number; difficulty: number }> = {}) => ({ gameId, category: extra.category ?? 'logic', solved: true, stars: extra.stars ?? 6, difficulty: extra.difficulty ?? 3, at });

describe('quests', () => {
  it('counts only what happened since a quest opened', () => {
    const now = Date.UTC(2026, 10, 30, 12);
    const results = [r('sudoku', now - 10_000), ...Array.from({ length: 5 }, (_, i) => r('sudoku', now + i))];
    const purchases = [{ itemId: 'bench', at: now + 1 }, { itemId: 'tree', at: now + 2 }];
    const board = questBoard(results, purchases, new Set(), { p1: now }, now + 100);
    const p1 = board.find((s) => s.quest.id === 'p1')!;
    expect(p1.progress.map((p) => p.value)).toEqual([5, 2]);
    expect(p1.done).toBe(true);
  });

  it('shows one project at a time and the next step of a chain after a claim', () => {
    const now = Date.now();
    const board = questBoard([], [], new Set(['quest:p1', 'quest:cw0']), {}, now);
    expect(board.filter((s) => s.quest.kind === 'project').map((s) => s.quest.id)).toEqual(['p2']);
    expect(board.some((s) => s.quest.id === 'cw1')).toBe(true);
    expect(board.some((s) => s.quest.id === 'cw0')).toBe(false);
  });

  it('never asks to spend stars outside the city projects', () => {
    for (const q of QUESTS.filter((q) => q.kind !== 'project')) for (const g of q.goals) expect(['decorate', 'upgrade']).not.toContain(g.type);
  });

  it('weekly quests reset each Monday', () => {
    const mon = weekOf(Date.UTC(2026, 11, 2, 12));
    const w = QUESTS.find((q) => q.kind === 'weekly')!;
    expect(claimId(w, mon.start)).toContain(mon.key);
    expect(claimId(w, mon.start + 7 * 86400_000)).not.toBe(claimId(w, mon.start));
  });
});

import { friendship, friendPoints } from './friends';

describe('friendship', () => {
  it('grows with the resident’s own claimed tasks, never with others’', () => {
    const ids = new Set(['quest:p1', 'quest:p2', 'quest:cw0', 'quest:w-cats:2026-W48', 'ach:first']);
    expect(friendPoints('maya', ids)).toBe(3);
    expect(friendPoints('alon', ids)).toBe(1);
    expect(friendship('maya', ids).stage).toBe(2);
    expect(friendship('lily', ids).stage).toBe(0);
  });
});
