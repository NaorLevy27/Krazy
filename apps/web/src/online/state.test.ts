import { describe, expect, it } from 'vitest';
import type { Duel } from './account';
import { SHARED } from './duel';
import { stateOf } from './state';

const now = Date.parse('2026-12-29T18:00:00Z');
const duel = (x: Partial<Duel>): Duel => ({ id: 'd', gameId: 'table-pairs', difficulty: 2, status: 'invited', winner: null, mine: true, createdAt: '2026-12-29T17:59:30Z', startAt: null, rival: { id: 'r', name: 'r' }, players: {}, ...x });
const say = (x: Partial<Duel>) => stateOf(duel(x), 'me', now).state;

describe('one state for a game with a friend', () => {
  it('names each stage, and an invitation nobody answered runs out', () => {
    expect(say({})).toBe('waiting');
    expect(say({ mine: false })).toBe('asked');
    expect(say({ acceptedAt: '2026-12-29T17:59:50Z' })).toBe('ready');
    expect(say({ createdAt: '2026-12-29T17:50:00Z' })).toBe('expired');
    expect(say({ status: 'cancelled' })).toBe('expired');
    expect(say({ status: 'playing', createdAt: '2026-12-29T17:00:00Z' })).toBe('playing');
    expect(say({ status: 'done' })).toBe('done');
  });
  it('is never both open and past', () => {
    for (const status of ['invited', 'playing', 'done', 'declined', 'cancelled'] as const) {
      const s = stateOf(duel({ status }), 'me', now);
      expect(s.open && s.past).toBe(false);
      expect(s.open || s.past).toBe(true);
    }
  });
  it('keeps the games that are only for one out of the friends list', () => {
    for (const g of ['escape-room', 'flow', 'water-sort', 'loops', 'magic-square', 'word-square']) expect(SHARED(g)).toBe(false);
    for (const g of ['crossword', 'wordle', 'sudoku', 'places', 'hangman']) expect(SHARED(g)).toBe(true);
  });
});
