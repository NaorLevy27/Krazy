/* The boxes of the claw machine, 28 by 28. What is in one is seen only when it opens. */
const INK = '#150d3a', BOX = 28;
const mix = (hex: string, to: string, k: number) => {
  const n = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [n(hex), n(to)];
  return `#${a!.map((x, i) => Math.round(x + (b![i]! - x) * k).toString(16).padStart(2, '0')).join('')}`;
};

const boxes = new Map<string, HTMLCanvasElement>();
/** A closed box with a question on it; the golden one is gold. `open`: its lid is off. */
export function krazyBox(color: string, open = false): HTMLCanvasElement {
  const key = `${color}${open}`, had = boxes.get(key);
  if (had) return had;
  const el = document.createElement('canvas');
  el.width = el.height = BOX;
  const ctx = el.getContext('2d');
  if (!ctx) return el;
  const box = (x: number, y: number, w: number, h: number, c: string) => ((ctx.fillStyle = c), ctx.fillRect(x, y, w, h));
  const dark = mix(color, INK, 0.38), light = mix(color, '#ffffff', 0.45);
  box(3, 9, 22, 17, INK), box(4, 10, 20, 15, color), box(18, 10, 6, 15, dark), box(4, 10, 2, 14, light), box(4, 23, 20, 2, dark);
  if (open) (box(4, 8, 20, 4, INK), box(5, 9, 18, 2, '#fff8d6'));
  else {
    box(1, 4, 26, 8, INK), box(2, 5, 24, 6, mix(color, '#ffffff', 0.16)), box(2, 5, 24, 1, light), box(20, 6, 6, 5, dark), box(2, 10, 24, 1, dark);
    // A little window of stars on the lid.
    box(6, 7, 2, 2, '#ffd23f'), box(21, 7, 2, 2, '#ffd23f');
  }
  // The question mark.
  box(10, 13, 8, 10, '#ffffff'), box(10, 13, 1, 1, color), box(17, 13, 1, 1, dark), box(10, 22, 1, 1, color), box(17, 22, 1, 1, dark);
  [[12, 14, 4, 1], [15, 15, 1, 2], [13, 17, 2, 1], [13, 18, 1, 1], [13, 20, 1, 1], [12, 15, 1, 1]].forEach(([x, y, w, h]) => box(x!, y!, w!, h!, '#d1268b'));
  boxes.set(key, el);
  return el;
}
/** The lid by itself, to fly off. */
export function krazyLid(color: string): HTMLCanvasElement {
  const key = `${color}lid`, had = boxes.get(key);
  if (had) return had;
  const el = document.createElement('canvas');
  el.width = el.height = BOX;
  el.getContext('2d')?.drawImage(krazyBox(color), 0, 0, 28, 12, 0, 0, 28, 12);
  boxes.set(key, el);
  return el;
}
const boxUrls = new Map<string, string>();
export function krazyBoxUrl(color: string, part: 'closed' | 'open' | 'lid' = 'closed'): string {
  const key = `${color}${part}`;
  if (!boxUrls.has(key)) boxUrls.set(key, (part === 'lid' ? krazyLid(color) : krazyBox(color, part === 'open')).toDataURL());
  return boxUrls.get(key)!;
}
