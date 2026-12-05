/*
 * What the city's dock offers. Three menus, each about one thing, and every entry in exactly
 * one of them:
 *   משימות  what is asked of her: the main project, residents' requests, milestones, the journey
 *   לבנות   changing the city: the shop, storage, the layout tools
 *   מקומות  places to visit (home, wardrobe, and the buildings she has put up), plus two
 *           things to do with the view (a photo, evening)
 * Pure data, no React: the screen decides what each entry does when tapped.
 */

export type MenuKind = 'tasks' | 'build' | 'places';

export interface MenuItem {
  readonly id: string;
  readonly emoji: string;
  readonly name: string;
  readonly blurb?: string;
  /** A count worth noticing (things to collect, things waiting). */
  readonly badge?: number;
  /** A screen to go to; entries without one are handled by the screen. */
  readonly to?: string;
}

export interface MenuContext {
  readonly owned: ReadonlySet<string>;
  readonly project: { readonly title: string; readonly invested: number; readonly cost: number; readonly ready: boolean } | null;
  readonly chapterNo: number;
  readonly chapters: number;
  /** Residents' requests open, and how many of them are ready to collect. */
  readonly requests: number;
  readonly requestsReady: number;
  readonly questsReady: number;
  readonly stored: number;
  readonly lit: boolean;
  /** Every district built: evening lights are a reward for that. */
  readonly complete: boolean;
}

export const MENU_TITLE: Record<MenuKind, string> = { tasks: 'משימות', build: 'לבנות', places: 'מקומות' };

export const MENU_HINT: Partial<Record<MenuKind, string>> = {
  build: 'כדי להזיז, לסובב או להחזיר למחסן: לגעת בבניין בעיר.',
};

export function menuItems(kind: MenuKind, ctx: MenuContext): MenuItem[] {
  switch (kind) {
    case 'tasks': {
      const items: MenuItem[] = [];
      if (ctx.project)
        items.push({
          id: 'project',
          emoji: '🏗️',
          name: ctx.project.title,
          blurb: ctx.project.ready ? 'מוכן לחנוכה' : `הפרויקט הראשי · ${ctx.project.invested}/${ctx.project.cost} ★`,
          badge: ctx.project.ready ? 1 : 0,
        });
      items.push(
        {
          id: 'requests',
          emoji: '💌',
          name: 'בקשות התושבים',
          blurb: ctx.requestsReady ? `${ctx.requestsReady} מוכנות לאיסוף` : ctx.requests ? `${ctx.requests} פתוחות` : 'אין כרגע',
          badge: ctx.requestsReady,
        },
        { id: 'quests', emoji: '📜', name: 'אבני דרך', blurb: ctx.questsReady ? `${ctx.questsReady} מחכות לאיסוף` : 'יעדים ארוכים ופרסים', badge: ctx.questsReady, to: '/quests' },
        { id: 'journey', emoji: '🧭', name: 'המסע', blurb: `פרק ${ctx.chapterNo} מתוך ${ctx.chapters}`, to: '/progress' },
      );
      return items;
    }
    case 'build':
      return [
        { id: 'shop', emoji: '🛍️', name: 'חנות', blurb: 'לקנות ולהוסיף לעיר', to: '/shop' },
        { id: 'storage', emoji: '📦', name: 'מחסן', blurb: ctx.stored ? `${ctx.stored} מחכים להצבה` : 'ריק כרגע', badge: ctx.stored },
        { id: 'design', emoji: '🗂️', name: 'עיצוב העיר', blurb: 'בנייה אוטומטית, מאפס, ועיצובים שמורים' },
      ];
    case 'places': {
      const items: MenuItem[] = [
        { id: 'house', emoji: '🏡', name: 'הבית שלי', blurb: 'רהיטים, בובות ומדפים', to: '/house' },
        { id: 'me', emoji: '👗', name: 'הארון', blurb: 'בגדים, שיער וכובעים', to: '/me' },
      ];
      if (ctx.owned.has('museum')) items.push({ id: 'museum', emoji: '🖼️', name: 'המוזיאון', blurb: 'אוספים, שיאים וגביעים', to: '/museum' });
      return items;
    }
  }
}

/** The small actions at the foot of a menu: about the view, not a place. */
export function menuActions(kind: MenuKind, ctx: MenuContext): MenuItem[] {
  if (kind !== 'places') return [];
  const out: MenuItem[] = [{ id: 'photo', emoji: '📸', name: 'צילום' }];
  if (ctx.complete) out.push({ id: 'lights', emoji: ctx.lit ? '☀️' : '🌙', name: ctx.lit ? 'בוקר' : 'ערב' });
  return out;
}

/** The count on each dock button: the sum of what's worth noticing inside. */
export function dockBadge(kind: MenuKind, ctx: MenuContext): number {
  return menuItems(kind, ctx).reduce((n, i) => n + (i.badge ?? 0), 0);
}
