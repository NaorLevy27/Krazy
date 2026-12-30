import { describe, expect, it } from 'vitest';
import { mayOpen, ROOT, tabOf } from './places';

describe('five places', () => {
  it('every screen belongs to one tab, and every tab to its own address', () => {
    expect(['/games', '/games/free', '/stages/zip', '/story', '/together', '/arcade/claw', '/', '/daily', '/trail', '/shop', '/profile', '/shelf', '/shelf/all', '/friends'].map(tabOf)).toEqual(['games', 'games', 'games', 'games', 'games', 'arcade', 'home', 'home', 'home', 'home', 'home', 'shelf', 'shelf', 'friends']);
    for (const [id, to] of Object.entries(ROOT)) expect(tabOf(to)).toBe(id);
  });
  it('one window a visit', () => {
    expect([mayOpen(), mayOpen(), mayOpen()]).toEqual([true, false, false]);
  });
});
