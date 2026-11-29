import type { Layout } from '@krazy/economy';

/** City layouts she saved, to come back to later. Kept on this device. */
export interface Design {
  readonly id: string;
  readonly name: string;
  readonly at: number;
  readonly layout: Layout;
}

const KEY = 'krazy.designs';
export const MAX_DESIGNS = 8;

export function loadDesigns(): Design[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Design[];
    return Array.isArray(all) ? all : [];
  } catch {
    return [];
  }
}

function write(all: readonly Design[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage full or off: the design lasts this visit.
  }
}

export function saveDesign(name: string, layout: Layout): Design[] {
  const d: Design = { id: `d${Date.now().toString(36)}`, name: name.trim().slice(0, 24) || 'עיצוב', at: Date.now(), layout };
  const all = [d, ...loadDesigns()].slice(0, MAX_DESIGNS);
  write(all);
  return all;
}

export function deleteDesign(id: string): Design[] {
  const all = loadDesigns().filter((d) => d.id !== id);
  write(all);
  return all;
}

/**
 * A saved layout, as far as it still fits: only things she still owns, each once.
 * (Something stored since then simply goes back where it stood.)
 */
export function usable(design: Design, owned: ReadonlySet<string>): Layout {
  const seen = new Set<string>();
  return design.layout.filter((p) => {
    if (!owned.has(p.id) || seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
}
