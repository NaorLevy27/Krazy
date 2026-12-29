/*
 * Five places, each with one address. A tab remembers where it was left; a tap on the open one
 * goes back to its root. And one window at most opens by itself in a visit.
 */
export type TabId = 'games' | 'arcade' | 'home' | 'together' | 'me';
export const ROOT: Readonly<Record<TabId, string>> = { games: '/games', arcade: '/arcade', home: '/', together: '/together', me: '/profile' };
const UNDER: readonly [TabId, readonly string[]][] = [
  ['games', ['/games', '/stages', '/story']],
  ['arcade', ['/arcade']],
  ['together', ['/together', '/friends', '/table']],
  ['me', ['/profile', '/me', '/achievements', '/settings', '/guide']],
];
export const tabOf = (path: string): TabId => UNDER.find(([, all]) => all.some((p) => path === p || path.startsWith(`${p}/`)))?.[0] ?? 'home';

const left = new Map<TabId, string>(), scrolled = new Map<string, number>();
/** Written down by the tab bar, on every screen that has it. */
export const stay = (path: string, search = '') => left.set(tabOf(path), path + search);
export const scrollOf = (path: string) => scrolled.get(path) ?? 0;
export const keepScroll = (path: string, y: number) => scrolled.set(path, y);
/** Where a tap on a tab leads. */
export const goalOf = (tab: TabId, here: string): string => (tabOf(here) === tab ? ROOT[tab] : (left.get(tab) ?? ROOT[tab]));

let taken = false;
/** For a window that opens by itself: the first one to ask in a visit may, the others wait for the next. */
export const mayOpen = (): boolean => (taken ? false : (taken = true));
export const opened = () => void (taken = true);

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
  if (path && path !== '/' && !search && !/^\/(play|table)\//.test(path)) window.location.replace('#/');
}
