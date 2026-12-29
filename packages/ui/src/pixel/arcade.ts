import { krazyBox } from '../krazyk';

/*
 * The arcade hall from above: floor, walls and machines, one art pixel to a canvas pixel. Every
 * machine has two frames, for lamps that run.
 */
export const HALL_TILE = 16;
export type HallLight = 'small' | 'neon' | 'gold';
type Draw = (x: number, y: number, w: number, h: number, c: string) => void;

const INK = '#120a34';
export const HALL_COLORS: Readonly<Record<HallLight, { floor: readonly [string, string]; wall: string; trim: string; lamp: string }>> = {
  small: { floor: ['#2b1a6b', '#26165f'], wall: '#3a2390', trim: '#ff5ca8', lamp: '#ffd23f' },
  neon: { floor: ['#17306e', '#132961'], wall: '#1d4796', trim: '#5ce1e6', lamp: '#ff5ca8' },
  gold: { floor: ['#4a2a12', '#41240f'], wall: '#7a4a1a', trim: '#ffd23f', lamp: '#fff3a6' },
};

const made = new Map<string, HTMLCanvasElement>();
function sheet(key: string, w: number, h: number, paint: (r: Draw, g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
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
/** A row of lamps that seem to run: every other one is lit, and they swap. */
const lamps = (r: Draw, x: number, y: number, n: number, step: number, on: string, frame: number) => {
  for (let i = 0; i < n; i++) r(x + i * step, y, 2, 2, (i + frame) % 2 ? on : '#6b4a1a');
};

export type MachineId = 'claw' | 'wheel' | 'shoot' | 'pins' | 'counter' | 'kiosk' | 'pedestal' | 'plant' | 'night' | 'nightOpen' | 'gate' | 'gateGold';
/** Size of each, and where its foot is: the bottom row stands on the floor. */
export const MACHINE: Readonly<Record<MachineId, { readonly w: number; readonly h: number }>> = {
  claw: { w: 64, h: 92 },
  wheel: { w: 32, h: 56 },
  shoot: { w: 32, h: 56 },
  pins: { w: 32, h: 56 },
  counter: { w: 112, h: 26 },
  kiosk: { w: 64, h: 62 },
  pedestal: { w: 16, h: 18 },
  plant: { w: 16, h: 30 },
  night: { w: 48, h: 46 },
  nightOpen: { w: 48, h: 46 },
  gate: { w: 8, h: 40 },
  gateGold: { w: 8, h: 40 },
};

const BOXES = ['#ff5ca8', '#5ce1e6', '#8f6bff', '#5fd38d', '#ff9f45'];
const PAINT: Readonly<Record<MachineId, (r: Draw, f: number, g: CanvasRenderingContext2D) => void>> = {
  claw(r, f, g) {
    r(0, 4, 64, 88, INK), r(1, 5, 62, 86, '#d1268b'), r(55, 5, 8, 86, '#96195f'), r(1, 5, 3, 86, '#ff7dbd');
    // The sign.
    r(4, 0, 56, 14, INK), r(5, 1, 54, 12, '#ffd23f'), r(5, 11, 54, 2, '#c98f12');
    lamps(r, 8, 2, 13, 4, '#fff', f);
    for (const [i, c] of ['#d1268b', '#7b3cff', '#d1268b', '#7b3cff', '#d1268b'].entries()) r(14 + i * 8, 6, 5, 4, c);
    // The glass, and the heap in it.
    r(6, 17, 52, 48, INK), r(7, 18, 50, 46, '#3b1f8f'), r(7, 18, 50, 5, '#2a1470'), r(7, 50, 50, 14, '#241162');
    g.save(), g.beginPath(), g.rect(7, 18, 50, 46), g.clip();
    const put = (x: number, y: number, c: string) => g.drawImage(krazyBox(c), 0, 2, 28, 26, x, y, 15, 14);
    put(8, 52, BOXES[0]!), put(22, 53, BOXES[1]!), put(36, 52, BOXES[2]!), put(47, 53, BOXES[4]!), put(15, 42, BOXES[3]!), put(30, 42, BOXES[0]!), put(42, 43, BOXES[1]!), put(24, 34, BOXES[2]!);
    r(50, 45, 7, 7, '#ffd23f'), r(51, 45, 3, 2, '#fff3a6');
    // The claw swings with the lamps.
    const x = f ? 34 : 24;
    r(x, 18, 1, 10, '#dfe6ff'), r(x - 3, 28, 7, 2, '#dfe6ff'), r(x - 4, 30, 2, 4, '#b9c4e8'), r(x + 3, 30, 2, 4, '#b9c4e8');
    g.restore();
    r(11, 19, 2, 40, 'rgba(255,255,255,.18)'), r(15, 19, 1, 40, 'rgba(255,255,255,.12)');
    // The panel, a stick and a button, and the hatch.
    r(4, 66, 56, 8, '#ff7dbd'), r(4, 72, 56, 2, '#96195f'), r(14, 63, 2, 5, '#dfe6ff'), r(12, 60, 6, 5, f ? '#ffd23f' : '#ffe98a'), r(26, 67, 8, 3, '#5fd38d'), r(38, 67, 5, 3, '#5ce1e6');
    r(10, 77, 24, 11, INK), r(12, 79, 20, 7, '#3b0f38'), r(12, 79, 20, 2, '#5e1a58'), r(42, 78, 10, 7, INK), r(46, 79, 2, 5, '#ffd23f');
  },
  wheel(r, f) {
    r(1, 14, 30, 42, INK), r(2, 15, 28, 40, '#2f9e63'), r(25, 15, 5, 40, '#1f7247'), r(2, 15, 2, 40, '#7be0a4');
    r(0, 0, 32, 32, INK);
    for (let y = 1; y < 31; y++)
      for (let x = 1; x < 31; x++) {
        const dx = x - 15.5, dy = y - 15.5, d = Math.hypot(dx, dy);
        if (d > 15) continue;
        const k = Math.floor(((Math.atan2(dy, dx) + Math.PI) / Math.PI) * 4 + f * 0.5) % 4;
        r(x, y, 1, 1, d > 13 ? '#ffd23f' : d < 3 ? '#fff' : ['#ff5ca8', '#7b3cff', '#5ce1e6', '#ff9f45'][k]!);
      }
    r(14, 0, 4, 5, '#fff'), r(5, 34, 22, 9, INK), r(6, 35, 20, 7, '#0c3b28'), lamps(r, 8, 37, 5, 4, '#ffd23f', f), r(10, 46, 12, 4, '#ffd23f'), r(10, 49, 12, 1, '#c98f12');
  },
  shoot(r, f) {
    r(1, 2, 30, 54, INK), r(2, 3, 28, 52, '#e08a1e'), r(25, 3, 5, 52, '#a55f0c'), r(2, 3, 2, 52, '#ffc56b');
    r(3, 4, 26, 6, '#1a1046'), lamps(r, 6, 6, 5, 5, '#ffd23f', f);
    r(4, 12, 24, 24, INK), r(5, 13, 22, 22, '#2a5fae'), r(5, 29, 22, 6, '#2f9e63');
    const duck = (x: number, y: number, c: string) => (r(x, y, 5, 3, c), r(x + 3, y - 2, 3, 3, c), r(x + 6, y - 1, 1, 1, '#ff5ca8'));
    duck(f ? 8 : 6, 19, '#ffd23f'), duck(f ? 18 : 16, 25, '#fff'), r(6, 23, 20, 1, '#7a4a1a'), r(6, 29, 20, 1, '#7a4a1a');
    r(3, 38, 26, 6, '#ffc56b'), r(12, 36, 8, 3, '#dfe6ff'), r(18, 34, 2, 4, '#8894ab'), r(9, 48, 14, 5, INK), r(11, 50, 10, 2, '#5c3406');
  },
  pins(r, f) {
    r(1, 2, 30, 54, INK), r(2, 3, 28, 52, '#6a3df0'), r(25, 3, 5, 52, '#4826b0'), r(2, 3, 2, 52, '#a98bff');
    r(3, 4, 26, 6, '#1a1046'), lamps(r, 6, 6, 5, 5, '#5ce1e6', f + 1);
    r(4, 12, 24, 30, INK), r(5, 13, 22, 28, '#160c45');
    for (let row = 0; row < 5; row++) for (let i = 0; i < 5; i++) r(7 + i * 4 + (row % 2) * 2, 16 + row * 4, 1, 1, '#dfe6ff');
    r(f ? 12 : 17, f ? 22 : 29, 3, 3, '#ffd23f');
    for (const [i, c] of ['#5fd38d', '#5ce1e6', '#ff5ca8', '#5ce1e6', '#5fd38d'].entries()) r(6 + i * 4, 37, 3, 4, c);
    r(3, 44, 26, 4, '#a98bff'), r(9, 50, 14, 4, INK);
  },
  counter(r, f) {
    r(0, 0, 112, 26, INK), r(1, 1, 110, 7, '#ffb8dc'), r(1, 6, 110, 2, '#c97fa8');
    for (let x = 0; x < 11; x++) r(1 + x * 10, 8, 10, 17, x % 2 ? '#d1268b' : '#8f1c62');
    r(1, 23, 110, 2, '#4a0d33');
    // Rolls of tickets and a bell.
    r(12, 0, 8, 4, '#ffd23f'), r(14, 1, 4, 2, '#c98f12'), r(24, 2, 14, 2, '#ffd23f'), r(88, 0, 7, 5, f ? '#fff3a6' : '#ffd23f'), r(87, 4, 9, 2, '#c98f12');
  },
  kiosk(r, f) {
    r(2, 14, 60, 48, INK), r(3, 15, 58, 46, '#5a2fd6'), r(52, 15, 9, 46, '#3f1fa0'), r(3, 15, 2, 46, '#8f6bff');
    // A striped awning.
    for (let i = 0; i < 8; i++) r(i * 8, 6, 8, 12, i % 2 ? '#fff' : '#e8319f'), r(i * 8 + 1, 18, 6, 2, i % 2 ? '#fff' : '#e8319f');
    r(0, 4, 64, 3, INK), r(20, 0, 24, 6, INK), r(21, 1, 22, 4, '#ffd23f'), lamps(r, 23, 2, 5, 4, '#fff', f);
    r(7, 23, 50, 18, INK), r(8, 24, 48, 16, '#1a1046'), r(8, 38, 48, 2, '#8f6bff');
    const pack = (x: number, c: string, b: string) => (r(x, 29, 11, 9, c), r(x + 4, 29, 3, 9, b), r(x - 1, 28, 13, 3, c), r(x + 2, 25, 3, 3, b), r(x + 6, 25, 3, 3, b));
    pack(11, '#7b3cff', '#2fd9ff'), pack(26, '#c9d3e4', '#e8319f'), pack(41, '#ffc928', '#e8319f');
    r(4, 42, 56, 4, '#8f6bff'), r(12, 50, 40, 7, '#3f1fa0'), lamps(r, 15, 52, 9, 4, '#ff5ca8', f);
  },
  pedestal(r) {
    r(1, 6, 14, 12, INK), r(2, 7, 12, 10, '#5c48bd'), r(10, 7, 4, 10, '#43339a'), r(0, 3, 16, 5, INK), r(1, 4, 14, 3, '#8f7bf0');
  },
  plant(r) {
    r(3, 18, 10, 12, INK), r(4, 19, 8, 10, '#d1268b'), r(9, 19, 3, 10, '#96195f'), r(3, 18, 10, 3, '#ff7dbd');
    for (const [x, y, w, h] of [[7, 4, 2, 14], [3, 7, 3, 7], [10, 6, 3, 8], [1, 10, 3, 5], [12, 10, 3, 5], [5, 2, 3, 6]] as const) r(x, y, w, h, '#2fae6b'), r(x, y, 1, h, '#7be0a4');
  },
  night: (r) => door(r, false),
  nightOpen: (r) => door(r, true),
  gate: (r, f) => bars(r, f, '#5ce1e6'),
  gateGold: (r, f) => bars(r, f, '#ffd23f'),
};
function door(r: Draw, open: boolean) {
  r(0, 0, 48, 46, INK), r(2, 2, 44, 44, open ? '#c98f12' : '#2a2050'), r(5, 5, 38, 41, open ? '#fff3a6' : '#0b0626');
  if (open) r(12, 10, 24, 36, '#ffffff');
  else r(23, 5, 2, 41, '#2a2050');
  // The moon.
  for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) if (x * x + y * y <= 81 && (x + 5) * (x + 5) + (y + 3) * (y + 3) > 60) r(24 + x, 20 + y, 1, 1, open ? '#e08a1e' : '#ffd23f');
  for (const [x, y] of [[10, 10], [36, 12], [12, 30], [37, 33], [30, 38]] as const) r(x, y, 1, 1, '#fff');
}
function bars(r: Draw, f: number, c: string) {
  r(0, 0, 8, 4, INK), r(0, 36, 8, 4, INK);
  for (let y = 5; y < 36; y += 5) r(1, y, 6, 2, (y + f) % 2 ? c : 'rgba(255,255,255,.75)');
}
export const machine = (id: MachineId, frame: 0 | 1 = 0): HTMLCanvasElement => sheet(`${id}${frame}`, MACHINE[id].w, MACHINE[id].h, (r, g) => PAINT[id](r, frame, g));

/** The floor and the back wall, once; then whatever stands on them. `cells`: '#' is a wall. */
export function hallFloor(cols: number, rows: number, light: HallLight, back: number, inWing: (x: number, y: number) => HallLight | null): HTMLCanvasElement {
  const T = HALL_TILE, el = document.createElement('canvas');
  el.width = cols * T;
  el.height = rows * T;
  const g = el.getContext('2d');
  if (!g) return el;
  const r: Draw = (x, y, w, h, c) => ((g.fillStyle = c), g.fillRect(x, y, w, h));
  const main = HALL_COLORS[light];
  for (let y = back; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const wing = inWing(x, y), c = HALL_COLORS[wing ?? light], X = x * T, Y = y * T;
      r(X, Y, T, T, c.floor[(x + y) % 2]!);
      // The carpet's old arcade pattern: squiggles and dots, always the same ones.
      const n = (x * 7 + y * 13) % 11;
      if (n === 0) r(X + 4, Y + 5, 5, 1, c.trim + '66'), r(X + 8, Y + 6, 1, 3, c.trim + '66');
      if (n === 4) r(X + 10, Y + 10, 2, 2, '#ffd23f55');
      if (n === 7) r(X + 5, Y + 9, 1, 4, '#5ce1e655'), r(X + 3, Y + 11, 5, 1, '#5ce1e655');
    }
  // The back wall: panels, a skirting, and a strip of light.
  r(0, 0, el.width, back * T, main.wall);
  for (let x = 0; x < el.width; x += 32) r(x, 0, 1, back * T, 'rgba(0,0,0,.25)'), r(x + 1, 0, 1, back * T, 'rgba(255,255,255,.07)');
  r(0, 0, el.width, 5, INK);
  for (let x = 4; x < el.width; x += 10) r(x, 2, 4, 2, main.lamp);
  r(0, back * T - 6, el.width, 6, '#1a1046'), r(0, back * T - 6, el.width, 1, main.trim), r(0, back * T, el.width, 5, 'rgba(0,0,0,.3)');
  return el;
}
/** A round rug under what matters. */
export function rug(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, a: string, b: string) {
  for (let y = -ry; y <= ry; y++)
    for (let x = -rx; x <= rx; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (d > 1) continue;
      g.fillStyle = d > 0.86 ? b : d > 0.74 ? a : d > 0.66 ? b : a;
      g.fillRect(cx + x, cy + y, 1, 1);
    }
}
/** A piece of the low inner wall, one tile wide. */
export function lowWall(g: CanvasRenderingContext2D, x: number, y: number, c: string, front: boolean) {
  g.fillStyle = INK;
  g.fillRect(x, y - 10, HALL_TILE, HALL_TILE + 10);
  g.fillStyle = c;
  g.fillRect(x, y - 9, HALL_TILE, front ? 7 : HALL_TILE + 9);
  if (front) (g.fillStyle = '#1f1259'), g.fillRect(x, y - 2, HALL_TILE, 17), (g.fillStyle = 'rgba(255,255,255,.08)'), g.fillRect(x + 7, y - 2, 1, 17);
}
