/*
 * The coin pusher, seen from above: a plate moves in and out under a wall, coins dropped on it
 * lie down, the wall sweeps them forward when the plate pulls back, and whatever crosses the
 * front edge falls. Coins are circles that push each other. The moment of the drop is the skill:
 * a coin comes down on one line, and if the wall is over that line it lands on the wall and is lost.
 */
export const PW = 300, PH = 330, WALL_Y = 74, EDGE = 292, SWING = 46;
/** Where a dropped coin comes down. */
export const LAND_Y = WALL_Y + SWING * 0.62;
export const COIN_R = 15, BUNDLE_R = 22;
export interface Disc {
  readonly key: number;
  readonly bundle: boolean;
  x: number;
  y: number;
  readonly r: number;
  /** Falling onto the plate: 1 up in the air, 0 landed. */
  air: number;
  /** Over the edge, or left on the wall: grows until it is gone. */
  gone: number;
  lost?: boolean;
}
export class Pusher {
  discs: Disc[] = [];
  time = 0;
  private next = 1;
  constructor(
    private readonly rand: () => number,
    private readonly fell: (d: Disc) => void,
    private readonly missed: () => void = () => undefined,
  ) {
    for (let i = 0; i < 34; i++) this.put(24 + rand() * (PW - 48), WALL_Y + SWING + 24 + rand() * (EDGE - WALL_Y - SWING - 42), false, 0);
    for (let i = 0; i < 5; i++) this.put(40 + rand() * (PW - 80), EDGE - 82 + rand() * 56, true, 0);
    // Settled and level with the edge before the first coin.
    const f = this.fell;
    (this as unknown as { fell: () => void }).fell = () => undefined;
    for (let i = 0; i < 400; i++) this.push(1 / 60);
    this.discs = this.discs.filter((d) => !d.gone);
    (this as unknown as { fell: typeof f }).fell = f;
  }
  /** The front of the moving wall. */
  wall(): number {
    return WALL_Y + (SWING * (1 - Math.cos(this.time * 2.1))) / 2;
  }
  put(x: number, y: number, bundle: boolean, air = 1): void {
    this.discs.push({ key: this.next++, bundle, x, y, r: bundle ? BUNDLE_R : COIN_R, air, gone: 0 });
  }
  /** A coin let go above `x`. */
  drop(x: number): void {
    this.put(Math.max(COIN_R + 4, Math.min(PW - COIN_R - 4, x + (this.rand() - 0.5) * 6)), 0, false, 1);
  }
  step(dt: number): void {
    for (let left = Math.min(dt, 0.05); left > 0; left -= 1 / 60) this.push(Math.min(left, 1 / 60));
  }
  private push(dt: number): void {
    this.time += dt;
    const w = this.wall();
    for (const d of this.discs) {
      if (d.air > 0) {
        d.air = Math.max(0, d.air - dt * 3.2);
        d.y = LAND_Y + d.r;
        if (!d.air && w > LAND_Y) (d.lost = true), (d.gone = 0.01), (d.y = LAND_Y), this.missed();
      }
      if (d.gone) d.gone += dt * (d.lost ? 1.4 : 2.6);
    }
    const down = this.discs.filter((d) => !d.air && !d.gone);
    for (let round = 0; round < 5; round++) {
      for (const d of down) {
        if (d.y < w + d.r) d.y = w + d.r;
        if (d.x < d.r) d.x = d.r;
        if (d.x > PW - d.r) d.x = PW - d.r;
      }
      for (let i = 0; i < down.length; i++)
        for (let j = i + 1; j < down.length; j++) {
          const p = down[i]!, q = down[j]!;
          const dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy) || 0.01;
          // They overlap a little, as coins in a pile do.
          const gap = (p.r + q.r) * 0.9 - dist;
          if (gap <= 0) continue;
          const nx = dx / dist, ny = dy / dist, heavy = p.bundle === q.bundle ? 0.5 : p.bundle ? 0.75 : 0.25;
          (p.x -= nx * gap * (1 - heavy)), (q.x += nx * gap * heavy);
          // Nothing pushes a coin back into the wall.
          (p.y -= ny * gap * (1 - heavy) * (ny > 0 ? 0.35 : 1)), (q.y += ny * gap * heavy * (ny > 0 ? 1.65 : 1));
        }
    }
    for (const d of down)
      if (d.y > EDGE) {
        d.gone = 0.01;
        this.fell(d);
      }
    this.discs = this.discs.filter((d) => d.gone < 1);
  }
}
