import { describe, expect, it } from 'vitest';
import { openDistricts } from './city';
import { builtId, checkInvest, investChoices, investedTotal, investId, isJourneyItem, JOURNEY, journeyState, stageOf } from './journey';

const P = (id: string, itemId = id, price = 0) => ({ id, itemId, price });
const state = (ps: ReturnType<typeof P>[]) => journeyState(ps, openDistricts(new Set(ps.map((p) => p.itemId))));

describe('journey', () => {
  it('starts at the first project of the first chapter', () => {
    const s = state([]);
    expect(s.active?.id).toBe('j-house');
    expect([s.chapterNo, s.step, s.steps]).toEqual([1, 1, 3]);
    expect(s.remaining).toBe(20);
    expect(s.stage).toBe(0);
  });

  it('climbs through the stages as stars go in', () => {
    expect([0, 6, 7, 14, 19, 20].map((n) => stageOf(n, 20))).toEqual([0, 0, 1, 2, 2, 3]);
    const s = state([P(investId('j-house', 'a'), investId('j-house', 'a'), 12)]);
    expect(s.invested).toBe(12);
    expect(s.stage).toBe(1);
    expect(s.ready).toBe(false);
    expect(state([P(investId('j-house', 'a'), investId('j-house', 'a'), 20)]).ready).toBe(true);
  });

  it('moves on once the building is opened', () => {
    const s = state([P(investId('j-house', 'a'), investId('j-house', 'a'), 20), P(builtId('j-house'), builtId('j-house')), P('pink-house:x', 'pink-house')]);
    expect(s.active?.id).toBe('j-cafe');
    expect(s.step).toBe(2);
  });

  it('counts a city built before the journey as done, never charging again', () => {
    const s = state(['pink-house', 'cafe', 'flower-shop'].map((i) => P(`${i}:1`, i, 10)));
    expect(s.active?.id).toBe('j-square');
    expect(s.chapterNo).toBe(2);
    // A district already open is done too.
    const t = state([...['pink-house', 'cafe', 'flower-shop'].map((i) => P(`${i}:1`, i, 10)), P('land:1', 'land:1', 20)]);
    expect(t.active?.id).toBe('j-bakery');
  });

  it('keeps stars put into a project even if its building was bought another way', () => {
    const s = state([P(investId('j-house', 'a'), investId('j-house', 'a'), 5), P('pink-house:1', 'pink-house', 8)]);
    expect(s.active?.id).toBe('j-house');
    expect(s.invested).toBe(5);
  });

  it('opens a district from the journey without the old building rule', () => {
    const open = openDistricts(new Set(['land:1']));
    expect(open.has(1)).toBe(true);
  });

  it('never takes more than needed or more than she has', () => {
    const s = state([P(investId('j-house', 'a'), investId('j-house', 'a'), 15)]);
    expect(checkInvest(s, 50, 100)).toEqual({ ok: true, amount: 5 });
    expect(checkInvest(s, 5, 3)).toEqual({ ok: false, reason: 'stars' });
    expect(checkInvest(s, 0, 30)).toEqual({ ok: false, reason: 'amount' });
    expect(checkInvest(s, 5, 30, true)).toEqual({ ok: false, reason: 'blocked' });
    expect(investChoices(state([]), 100)).toEqual([5, 10, 20]);
    expect(investChoices(state([]), 12)).toEqual([5, 10, 12]);
    expect(investChoices(state([]), 0)).toEqual([]);
  });

  it('ends after the hill house', () => {
    const all = JOURNEY.flatMap((p) => [P(builtId(p.id), builtId(p.id))]);
    const s = journeyState(all, new Set([0, 1, 2, 3]));
    expect(s.finished).toBe(true);
    expect(s.active).toBeNull();
  });

  it('knows which buildings belong to the journey', () => {
    expect(isJourneyItem('library')).toBe(true);
    expect(isJourneyItem('bench')).toBe(false);
    expect(investedTotal([P(investId('j-house', 'a'), 'x', 7), P('bench:1', 'bench', 4)])).toBe(7);
  });
});
