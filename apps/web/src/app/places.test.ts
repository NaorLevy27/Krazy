import { describe, expect, it } from 'vitest';
import { goalOf, mayOpen, stay, tabOf } from './places';

describe('five places', () => {
  it('every screen belongs to one tab', () => {
    expect(['/games', '/stages/zip', '/arcade/claw', '/', '/daily', '/trail', '/shop', '/together', '/friends', '/profile', '/settings'].map(tabOf)).toEqual(['games', 'games', 'arcade', 'home', 'home', 'home', 'home', 'together', 'together', 'me', 'me']);
  });
  it('a tab is found as it was left, and the open one goes to its root', () => {
    expect(goalOf('games', '/')).toBe('/games');
    stay('/stages/zip');
    expect(goalOf('games', '/')).toBe('/stages/zip');
    expect(goalOf('games', '/stages/zip')).toBe('/games');
    expect(goalOf('home', '/daily')).toBe('/');
  });
  it('one window a visit', () => {
    expect([mayOpen(), mayOpen(), mayOpen()]).toEqual([true, false, false]);
  });
});
