/*
 * Pachinko, with no pixels in it. A ball is shot up the right side by as much force as was
 * charged, comes over the arc, and falls through the pins into a pocket. The best pocket sits in
 * a cup that slides from side to side, so the moment counts as much as the force.
 */
export const NW = 300, NH = 360, BALL_R = 6, PIN_R = 3.2, POCKET_Y = 326;
const TOP = 52, GRAVITY = 620, LANE = 24;
export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Still going up the lane: where it will come out. */
  lane: number;
  readonly out: number;
}
export const PINS: readonly (readonly [number, number])[] = Array.from({ length: 9 }, (_, r) => {
  const shift = r % 2 ? 16 : 0;
  return Array.from({ length: 8 }, (_, c) => [16 + shift + c * 32, 92 + r * 24] as const).filter(([x]) => x < NW - LANE - 14);
}).flat();
export const BOARD = NW - LANE;

export class Pins {
  balls: Ball[] = [];
  time = 0;
  constructor(
    readonly pockets: readonly number[],
    private readonly on: (e: 'pin' | 'in', x: number, tickets: number) => void,
    private readonly rand: () => number = Math.random,
  ) {}
  /** The middle of the sliding cup, and half its width. */
  cup(): number {
    return BOARD / 2 + Math.sin(this.time * 1.15) * (BOARD / 2 - 40);
  }
  static readonly CUP = 23;
  /** `force` from 0 to 1. The harder, the further to the left it comes down. */
  shoot(force: number): void {
    const f = Math.max(0, Math.min(1, force));
    this.balls.push({ x: NW - LANE / 2, y: NH - 40, vx: 0, vy: 0, lane: 0, out: f });
  }
  step(dt: number): void {
    for (let left = Math.min(dt, 0.05); left > 0; left -= 1 / 240) this.tick(Math.min(left, 1 / 240));
  }
  private tick(dt: number): void {
    this.time += dt;
    for (const b of this.balls) {
      if (b.lane < 1) {
        b.lane += dt * 2.6;
        b.y = NH - 40 - Math.min(1, b.lane) * (NH - 40 - 34);
        if (b.lane >= 1) (b.x = NW - LANE - 8), (b.y = 34), (b.vx = -(18 + b.out * 235 + (this.rand() - 0.5) * 12)), (b.vy = -10);
        continue;
      }
      b.vy += GRAVITY * dt * (b.y < TOP ? 0.55 : 1);
      (b.x += b.vx * dt), (b.y += b.vy * dt);
      if (b.x < BALL_R) (b.x = BALL_R), (b.vx = Math.abs(b.vx) * 0.6);
      if (b.x > BOARD - BALL_R) (b.x = BOARD - BALL_R), (b.vx = -Math.abs(b.vx) * 0.6);
      for (const [px, py] of PINS) {
        const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy) || 0.01, gap = BALL_R + PIN_R - d;
        if (gap <= 0) continue;
        const nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny;
        (b.x += nx * gap), (b.y += ny * gap);
        if (v < 0) {
          (b.vx -= 1.5 * v * nx), (b.vy -= 1.5 * v * ny);
          b.vx += (this.rand() - 0.5) * 16;
          if (v < -60) this.on('pin', px, 0);
        }
      }
    }
    for (const b of this.balls.filter((x) => x.y > POCKET_Y)) {
      const cup = Math.abs(b.x - this.cup()) < Pins.CUP;
      const middle = (this.pockets.length - 1) / 2;
      const i = Math.min(this.pockets.length - 1, Math.floor((b.x / BOARD) * this.pockets.length));
      this.on('in', b.x, cup ? this.pockets[middle]! : i === middle ? 0 : this.pockets[i]!);
    }
    this.balls = this.balls.filter((x) => x.y <= POCKET_Y);
  }
}
