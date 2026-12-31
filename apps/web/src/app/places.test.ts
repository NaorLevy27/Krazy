import { describe, expect, it } from 'vitest';
import { keepOrigin, mayOpen, ROOT, tabOf, originOr } from './places';

describe('five places', () => {
  it('every screen belongs to one tab, and every tab to its own address', () => {
    expect(['/games', '/games/free', '/stages/zip', '/story', '/together', '/arcade/claw', '/', '/daily', '/trail', '/shop', '/profile', '/shelf', '/shelf/all', '/friends', '/me', '/settings'].map(tabOf)).toEqual(['home', 'home', 'home', 'home', 'friends', 'arcade', 'home', 'home', 'me', 'home', 'me', 'shelf', 'shelf', 'friends', 'me', 'me']);
    for (const [id, to] of Object.entries(ROOT)) expect(tabOf(to)).toBe(id);
  });
  it('one window a visit', () => {
    expect([mayOpen(), mayOpen(), mayOpen()]).toEqual([true, false, false]);
  });
});

it('back from a game or a machine goes to where it was opened from', () => {
  expect(originOr('/games')).toBe('/games');
  keepOrigin('/');
  keepOrigin('/arcade/claw');
  keepOrigin('/play/zip');
  expect(originOr('/games')).toBe('/');
});
