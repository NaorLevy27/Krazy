import { SETS } from '@krazy/economy';
import { HALL_TILE as T } from '@krazy/ui';
import { BACK, DOOR, type Size, type Spots } from './roomMap';
import { COLS } from './walk';

/*
 * The light in one's own part of the arcade. In the dark ones every screen, lamp and sign makes its
 * own round of light; at the disco spots of colour run over the floor.
 */
const DARK: Readonly<Record<string, string>> = { dusk: 'rgba(7, 3, 38, 0.56)', warm: 'rgba(74, 26, 4, 0.44)', disco: 'rgba(12, 2, 44, 0.42)', ...Object.fromEntries(SETS.map((s) => [s.id, `color-mix(in srgb, ${s.color} 22%, rgba(8, 2, 34, 0.62))`])) };
/** How far each piece of furniture shines, in art pixels. */
const GLOW: Readonly<Record<string, number>> = { lava: 46, jukebox: 48, soda: 42, tank: 44, popcorn: 34, lantern: 50, cauldron: 44, mirror: 54, rocket: 40, chest: 32 };

/** The dark, with holes in it where something shines. It changes only when things are moved. */
export function roomShade(s: Size, at: Spots, light: string): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = COLS * T;
  el.height = s.rows * T;
  const g = el.getContext('2d');
  if (!g) return el;
  g.fillStyle = DARK[light] ?? DARK.dusk!;
  g.fillRect(s.x0 * T, 0, s.wide * T, (s.rows - 1) * T);
  g.globalCompositeOperation = 'destination-out';
  const hole = (x: number, y: number, r: number, k = 0.95) => {
    // In steps, like everything else that is drawn here.
    for (let i = 4; i > 0; i--) (g.fillStyle = `rgba(0,0,0,${k / 2.2})`), g.beginPath(), g.arc(x, y, (r * i) / 4, 0, 7), g.fill();
  };
  for (const [id, [x, y]] of Object.entries(at)) {
    if (id.startsWith('m:')) hole((x + 1) * T, (y - 1) * T, 38);
    else if (GLOW[id.slice(2)]) hole((x + 1) * T, (y - 0.5) * T, GLOW[id.slice(2)]!);
  }
  hole((s.x0 + 4) * T, 30, 60), hole((s.x0 + s.wide - 4) * T, 30, 60), hole((DOOR[0] + 1) * T, BACK * T, 52);
  return el;
}
const SPOTS = ['255,92,168', '92,225,230', '255,210,63', '95,211,141', '176,107,255', '255,138,61'] as const;
export function disco(g: CanvasRenderingContext2D, s: Size, now: number, cx: number, cy: number, W: number, H: number, still: boolean): void {
  const t = still ? 0 : now / 1000, w = s.wide * T, h = (s.rows - 1 - BACK) * T;
  g.save();
  g.beginPath();
  g.rect(s.x0 * T - cx, BACK * T - cy, w, h);
  g.clip();
  g.globalCompositeOperation = 'lighter';
  SPOTS.forEach((c, i) => {
    const x = (s.x0 * T + w / 2 + Math.sin(t * (0.5 + i * 0.07) + i * 1.7) * w * 0.45 - cx) | 0, y = (BACK * T + h / 2 + Math.cos(t * (0.4 + i * 0.09) + i * 2.3) * h * 0.45 - cy) | 0;
    if (x < -40 || y < -30 || x > W + 40 || y > H + 30) return;
    for (const [r, a] of [[30, 0.12], [20, 0.16]] as const) (g.fillStyle = `rgba(${c},${a})`), g.beginPath(), g.ellipse(x, y, r, r * 0.6, 0, 0, 7), g.fill();
  });
  g.restore();
}
