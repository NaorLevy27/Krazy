import { describe, expect, it } from 'vitest';
import { dockBadge, menuActions, menuItems, type MenuContext, type MenuKind } from './cityMenus';

const base: MenuContext = {
  owned: new Set(),
  project: { title: 'חנות הפרחים', invested: 10, cost: 50, ready: false },
  chapterNo: 1,
  chapters: 5,
  requests: 0,
  requestsReady: 0,
  questsReady: 0,
  stored: 0,
  lit: false,
  complete: false,
};
const KINDS: MenuKind[] = ['tasks', 'build', 'places'];
const all = (ctx: MenuContext) => KINDS.flatMap((k) => [...menuItems(k, ctx), ...menuActions(k, ctx)]);

describe('city menus', () => {
  it('puts every entry in exactly one menu', () => {
    const ctx = { ...base, owned: new Set(['museum']), complete: true };
    const ids = all(ctx).map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('never sends two entries to the same screen', () => {
    const ctx = { ...base, owned: new Set(['museum', 'observatory']), complete: true };
    const to = all(ctx).flatMap((i) => (i.to ? [i.to] : []));
    expect(new Set(to).size).toBe(to.length);
  });

  it('keeps each menu short enough to take in at a glance', () => {
    const ctx = { ...base, owned: new Set(['museum', 'observatory']), complete: true };
    for (const k of KINDS) expect(menuItems(k, ctx).length, k).toBeLessThanOrEqual(4);
  });

  it('lists the main project first among the tasks, and drops it once the journey is over', () => {
    expect(menuItems('tasks', base)[0]!.id).toBe('project');
    expect(menuItems('tasks', { ...base, project: null }).map((i) => i.id)).not.toContain('project');
  });

  it('shows the museum only once it stands in the city', () => {
    expect(menuItems('places', base).map((i) => i.id)).not.toContain('museum');
    expect(menuItems('places', { ...base, owned: new Set(['museum']) }).map((i) => i.id)).toContain('museum');
  });

  it('offers evening lights only in a finished city, and names the switch by what it does', () => {
    expect(menuActions('places', base).map((i) => i.id)).toEqual(['photo']);
    expect(menuActions('places', { ...base, complete: true }).find((i) => i.id === 'lights')!.name).toBe('ערב');
    expect(menuActions('places', { ...base, complete: true, lit: true }).find((i) => i.id === 'lights')!.name).toBe('בוקר');
  });

  it('counts on the dock only what is waiting for her', () => {
    expect(dockBadge('tasks', base)).toBe(0);
    const busy = { ...base, requestsReady: 2, questsReady: 1, project: { ...base.project!, ready: true }, stored: 3 };
    expect(dockBadge('tasks', busy)).toBe(4);
    expect(dockBadge('build', busy)).toBe(3);
    expect(dockBadge('places', busy)).toBe(0);
  });

  it('says plainly when there is nothing open', () => {
    expect(menuItems('tasks', base).find((i) => i.id === 'requests')!.blurb).toBe('אין כרגע');
    expect(menuItems('build', base).find((i) => i.id === 'storage')!.blurb).toBe('ריק כרגע');
  });
});
