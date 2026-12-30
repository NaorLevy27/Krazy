/* Pictures painted once and kept, for the hall and the garden. */
export const INK = '#120a34';
export type Draw = (x: number, y: number, w: number, h: number, c: string) => void;

const made = new Map<string, HTMLCanvasElement>();
export function sheet(key: string, w: number, h: number, paint: (r: Draw, g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const had = made.get(key);
  if (had) return had;
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const g = el.getContext('2d');
  if (g) {
    g.imageSmoothingEnabled = false;
    paint((x, y, a, b, c) => ((g.fillStyle = c), g.fillRect(x, y, a, b)), g);
  }
  made.set(key, el);
  return el;
}
