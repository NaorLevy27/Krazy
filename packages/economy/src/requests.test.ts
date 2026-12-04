import { describe, expect, it } from 'vitest';
import type { Layout } from './city';
import { EMPTY_BOOK, isFulfilled, makeRequest, MAX_REQUESTS, REQUEST_EVERY_MS, serve, tickRequests, townSize, type RequestContext } from './requests';
import { balance } from './wallet';

const rng = (seed = 1) => {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
};
const layout: Layout = [{ id: 'a', itemId: 'pink-house', c: 1, r: 1, flip: false }];
const ctx: RequestContext = { owned: new Set(['pink-house']), open: new Set([0]), layout, walkers: 4, nextLand: null };

describe('resident requests', () => {
  it('asks for something she can build, from someone walking', () => {
    for (let s = 1; s < 40; s++) {
      const r = makeRequest(ctx, [], rng(s), 1000)!;
      expect(r.kind).toBe('build');
      expect(['pink-house', 'tree', 'cafe', 'lamp', 'flower-shop']).toContain(r.itemId);
      expect(r.resident).toBeLessThan(4);
      expect(r.reward).toBeGreaterThan(0);
      expect(r.text.length).toBeGreaterThan(5);
    }
  });

  it('never asks for a journey building before the journey has put it up', () => {
    // The beach is open (its land is owned), but the beach house comes through the journey.
    const beach: RequestContext = { ...ctx, owned: new Set(['pink-house', 'land:3']), open: new Set([0, 3]) };
    for (let s = 1; s < 200; s++) expect(makeRequest(beach, [], rng(s), 1000)?.itemId).not.toBe('beach-house');
    // Once the journey has built it, it is for sale and may be asked for.
    const built: RequestContext = { ...beach, owned: new Set([...beach.owned, 'beach-house']) };
    expect(Array.from({ length: 200 }, (_, s) => makeRequest(built, [], rng(s + 1), 1000)?.itemId)).toContain('beach-house');
  });

  it('replaces at once a request that can no longer be met', () => {
    const beach: RequestContext = { ...ctx, owned: new Set(['pink-house', 'land:3']), open: new Set([0, 3]) };
    const stale = { id: 'old', kind: 'build' as const, itemId: 'beach-house', resident: 1, text: '', reward: 16, baseline: 0, at: 0 };
    const book = tickRequests({ ...EMPTY_BOOK, active: [stale], lastAt: 5_000 }, beach, 6_000, rng());
    expect(book.active.map((r) => r.id)).not.toContain('old');
    expect(book.active).toHaveLength(1);
  });

  it('is done once one more of the item stands in the city', () => {
    const r = { ...makeRequest(ctx, [], rng(3), 1000)!, kind: 'build' as const, itemId: 'cafe', baseline: 0 };
    expect(isFulfilled(r, layout, ctx.open)).toBe(false);
    expect(isFulfilled(r, [...layout, { id: 'b', itemId: 'cafe', c: 2, r: 2, flip: false }], ctx.open)).toBe(true);
  });

  it('a land request is done when a district opens', () => {
    const r = { id: 'x', kind: 'land' as const, resident: 0, text: '', reward: 10, baseline: 4, at: 0 };
    expect(isFulfilled(r, layout, new Set([0, 1, 2, 3]))).toBe(false);
    expect(isFulfilled(r, layout, new Set([0, 1, 2, 3, 4]))).toBe(true);
  });

  it('comes at once for a new city, then one per interval, at most three', () => {
    let book = tickRequests(EMPTY_BOOK, ctx, 1_000, rng());
    expect(book.active).toHaveLength(1);
    expect(tickRequests(book, ctx, 2_000, rng()).active).toHaveLength(1);
    for (let k = 1; k <= 5; k++) book = tickRequests(book, ctx, 1_000 + k * REQUEST_EVERY_MS, rng(k));
    expect(book.active).toHaveLength(MAX_REQUESTS);
    expect(new Set(book.active.map((r) => r.resident)).size).toBe(MAX_REQUESTS);
  });

  it('nobody walking, nobody asks', () => {
    expect(tickRequests(EMPTY_BOOK, { ...ctx, walkers: 0 }, 1_000, rng())).toBe(EMPTY_BOOK);
  });

  it('serving a request removes it and counts it', () => {
    const book = tickRequests(EMPTY_BOOK, ctx, 1_000, rng());
    const after = serve(book, book.active[0]!.id, 5_000);
    expect(after.active).toHaveLength(0);
    expect(after.served).toBe(1);
  });

  it('bonus stars add to the balance', () => {
    expect(balance([], [], 5, [{ stars: 7 }, { stars: 3 }])).toBe(10);
  });
});

describe('town size', () => {
  it('names the stage and how far the next one is', () => {
    expect(townSize(0)).toMatchObject({ name: 'שכונה', next: { name: 'כפר', at: 8 }, missing: 8 });
    expect(townSize(25).name).toBe('עיירה');
    expect(townSize(30).progress).toBeCloseTo(0.5);
    expect(townSize(1000)).toMatchObject({ name: 'עיר בירה', next: null, progress: 1 });
  });
});
