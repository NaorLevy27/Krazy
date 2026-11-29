import { kindOf, type WorldItem } from './world';

/*
 * Building upgrades: every building (not ground pieces) goes from level 1 to 5, each level a
 * visible change on the map. A level is a purchase "up:<placement>:<level>", so it is paid,
 * saved and restored like everything else, and it stays with the building when it is moved
 * or stored.
 */

export const MAX_LEVEL = 5;
export const UPGRADE_PREFIX = 'up:';

/** Cost of reaching level 2..5, as a share of the building's own price. */
const SHARE = [0, 0.5, 1, 1.5, 2];

export interface Stage {
  readonly name: string;
  readonly adds: string;
}

export const STAGES: readonly Stage[] = [
  { name: 'בסיסי', adds: 'כמו שנבנה' },
  { name: 'מטופח', adds: 'אדניות פרחים בכניסה' },
  { name: 'עם גינה', adds: 'גדר לבנה ושיחים מסביב' },
  { name: 'מפואר', adds: 'דגל על התורן ופנסים בערב' },
  { name: 'מזהב', adds: 'עיטור זהב שמנצנץ' },
];

/** Buildings upgrade; trees, lamps and ground pieces stay as they are. */
export const canUpgrade = (item: WorldItem) => !item.flat && kindOf(item) === 'building';

export const upgradeId = (placementId: string, level: number) => `${UPGRADE_PREFIX}${placementId}:${level}`;

export function upgradePrice(item: WorldItem, toLevel: number): number {
  return Math.max(4, Math.round(item.price * (SHARE[toLevel - 1] ?? 2)));
}

/** Levels of every placed or stored thing, from the upgrade purchases. Missing = level 1. */
export function levelsFrom(purchases: readonly { id: string }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of purchases) {
    if (!p.id.startsWith(UPGRADE_PREFIX)) continue;
    const rest = p.id.slice(UPGRADE_PREFIX.length);
    const cut = rest.lastIndexOf(':');
    const target = rest.slice(0, cut);
    const level = Number(rest.slice(cut + 1));
    if (level > (out.get(target) ?? 1)) out.set(target, Math.min(MAX_LEVEL, level));
  }
  return out;
}
