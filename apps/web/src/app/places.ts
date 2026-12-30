/*
 * Five places, each with one address, and a tap on a tab always leads to it. Whatever is about the
 * player opens from the square at the corner of home. And one window at most opens by itself in a
 * visit.
 */
export type TabId = 'games' | 'arcade' | 'home' | 'shelf' | 'friends';
export const ROOT: Readonly<Record<TabId, string>> = { games: '/games', arcade: '/arcade', home: '/', shelf: '/shelf', friends: '/friends' };
const UNDER: readonly [TabId, readonly string[]][] = [
  ['games', ['/games', '/stages', '/story', '/together', '/table', '/local']],
  ['arcade', ['/arcade']],
  ['shelf', ['/shelf']],
  ['friends', ['/friends', '/visit']],
];
export const tabOf = (path: string): TabId => UNDER.find(([, all]) => all.some((p) => path === p || path.startsWith(`${p}/`)))?.[0] ?? 'home';

const scrolled = new Map<string, number>();
export const scrollOf = (path: string) => scrolled.get(path) ?? 0;
export const keepScroll = (path: string, y: number) => scrolled.set(path, y);

/** The last screen that is a place, and not a game or a machine: where "back" from one of those goes. */
let from: string | null = null;
export const keepOrigin = (path: string) => {
  if (!/^\/(play|table)\/|^\/arcade\/(?!mine)/.test(path)) from = path;
};
export const originOr = (other: string) => from ?? other;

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
