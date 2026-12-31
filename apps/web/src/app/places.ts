/*
 * Five places, each with one address, and a tap on a tab always leads to it. Whatever is about the
 * player is under the last of them, friends and settings too. And one window at most opens by
 * itself in a visit.
 */
export type TabId = 'games' | 'arcade' | 'home' | 'shelf' | 'me';
export const ROOT: Readonly<Record<TabId, string>> = { games: '/games', arcade: '/arcade', home: '/', shelf: '/shelf', me: '/profile' };
const UNDER: readonly [TabId, readonly string[]][] = [
  ['games', ['/games', '/stages', '/story', '/together', '/table', '/local', '/party', '/find']],
  ['arcade', ['/arcade']],
  ['shelf', ['/shelf', '/garden']],
  ['me', ['/profile', '/friends', '/visit', '/me', '/gifts', '/achievements', '/settings', '/guide', '/trail', '/levels']],
];
export const tabOf = (path: string): TabId => UNDER.find(([, all]) => all.some((p) => path === p || path.startsWith(`${p}/`)))?.[0] ?? 'home';

const scrolled = new Map<string, number>();
export const scrollOf = (path: string) => scrolled.get(path) ?? 0;
export const keepScroll = (path: string, y: number) => scrolled.set(path, y);

/** The last screen that is a place, and not a game or a machine: where "back" from one of those goes. */
let from: string | null = null;
export const keepOrigin = (path: string) => {
  if (!/^\/quick$|^\/(play|table|find|party)\/|^\/arcade\/(?!mine)/.test(path)) from = path;
};
export const originOr = (other: string) => from ?? other;

let taken = false;
/** For a window that opens by itself: the first one to ask in a visit may, the others wait for the next. */
export const mayOpen = (): boolean => (taken ? false : (taken = true));

const LIVE = 'krazy.live';
/** A fresh start always begins at home. A link that carries something, a board or a table stays where it leads. */
export function startAtHome(): void {
  try {
    if (sessionStorage.getItem(LIVE)) return;
    sessionStorage.setItem(LIVE, '1');
  } catch {
    return;
  }
  const [path = '', search] = window.location.hash.replace(/^#/, '').split('?');
  if (path && path !== '/' && !search && !/^\/(play|table|party)\//.test(path)) window.location.replace('#/');
}
