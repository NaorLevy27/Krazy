/*
 * What goes on behind the glass, with no pixels in it: boxes that fall, roll and pile up, and a
 * claw on a cable that swings when it is pushed about. The screen draws it and gives it orders;
 * whether a box is held is decided outside, the moment the claw closes, and played out here.
 */
export const W = 320, H = 400;
export const RAIL = 40, FLOOR = 372, LEFT = 10, RIGHT = 310;
/** The chute, on the left, behind a low wall. */
export const CHUTE = 74, WALL = 292;
export const R = 25;
const REST = 46, SPEED = 135, GRAVITY = 1000;

export interface Body {
  readonly key: number;
  readonly doll: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  held: boolean;
}
export type Phase = 'aim' | 'drop' | 'close' | 'lift' | 'carry' | 'release' | 'back';
export type SceneEvent = 'bump' | 'closed' | 'slip' | 'near' | 'out' | 'ready';
export interface Grab {
  readonly body: Body | null;
  /** 1 right over the middle, 0 at the edge or beside it. */
  readonly aim: number;
}
type Outcome = 'hold' | 'slip' | 'air';

export class Scene {
  bodies: Body[] = [];
  phase: Phase = 'aim';
  /** Where the trolley is on its rail, and how fast. */
  x = 200;
  private v = 0;
  /** The cable: its length, its angle and how fast that changes. */
  cable = REST;
  swing = 0;
  private spin = 0;
  /** Prongs: 1 open, 0 closed. */
  open = 1;
  /** Shaking under a doll about to fall, 0 to 1. */
  strain = 0;
  /** Where the player is steering: a direction, or a place on the rail. */
  dir: -1 | 0 | 1 = 0;
  want: number | null = null;
  held: Body | null = null;
  private outcome: Outcome | null = null;
  private slipAt = 0;
  private scare = 0;
  private wait = 0;
  private next = 1;

  constructor(
    dolls: readonly number[],
    private readonly on: (e: SceneEvent, body?: Body) => void,
    private readonly ask: (g: Grab) => void,
    private readonly rand: () => number = Math.random,
  ) {
    dolls.forEach((d, i) => this.add(d, 60 - i * 34));
    // They settle before anyone looks.
    for (let i = 0; i < 260; i++) this.settle(1 / 90);
  }

  add(doll: number, y = RAIL + 30): Body {
    const b: Body = { key: this.next++, doll, x: CHUTE + R + 14 + this.rand() * (RIGHT - CHUTE - 2 * R - 24), y, vx: (this.rand() - 0.5) * 40, vy: 0, a: (this.rand() - 0.5) * 0.7, va: 0, held: false };
    this.bodies.push(b);
    return b;
  }
  tip(): { x: number; y: number } {
    return { x: this.x + Math.sin(this.swing) * this.cable, y: RAIL + Math.cos(this.swing) * this.cable };
  }
  drop(): boolean {
    if (this.phase !== 'aim') return false;
    (this.phase = 'drop'), (this.dir = 0), (this.want = null);
    return true;
  }
  /** The answer to `ask`: what the closing claw came to. */
  decide(outcome: Outcome): void {
    this.outcome = outcome;
    // Held for good, and still a fright now and then: nobody knows before it is out.
    this.scare = outcome === 'hold' && this.rand() < 0.45 ? 0.4 + this.rand() * 0.35 : 0;
    if (outcome === 'slip') this.slipAt = 0.45 + this.rand() * 0.42;
  }
  /** The doll the claw would close on, straight below its tip: the highest one it touches. */
  under(): Grab {
    const { x } = this.tip();
    let best: Body | null = null;
    for (const b of this.bodies) if (!b.held && b.x > CHUTE + 6 && Math.abs(b.x - x) < R + 7 && (!best || b.y < best.y - 6 || (Math.abs(b.y - best.y) <= 6 && Math.abs(b.x - x) < Math.abs(best.x - x)))) best = b;
    return { body: best, aim: best ? Math.max(0, 1 - Math.abs(best.x - x) / (R + 7)) : 0 };
  }

  step(dt: number): void {
    // Small, even steps, so a slow phone gets the same pile as a fast one.
    for (let left = Math.min(dt, 0.05); left > 0; left -= 1 / 120) this.tick(Math.min(left, 1 / 120));
  }

  private tick(dt: number): void {
    const was = this.v;
    const low = CHUTE + 22, high = RIGHT - 20;
    if (this.phase === 'aim') {
      const pull = this.want !== null ? Math.max(-1, Math.min(1, (this.want - this.x) / 22)) : this.dir;
      this.v += (pull * SPEED - this.v) * Math.min(1, dt * 9);
      this.x += this.v * dt;
      if (this.x < low || this.x > high) (this.x = Math.max(low, Math.min(high, this.x))), (this.v = 0);
    } else if (this.phase === 'drop') {
      this.v *= 1 - Math.min(1, dt * 14);
      this.cable += 250 * dt;
      const tip = this.tip(), g = this.under();
      const floor = g.body ? g.body.y - R * 0.55 : FLOOR - 16;
      if (tip.y >= floor) {
        this.phase = 'close';
        this.wait = 0.34;
        this.on('bump');
        // The others feel it.
        for (const b of this.bodies) if (Math.abs(b.x - tip.x) < R * 2.4 && b !== g.body) (b.vx += Math.sign(b.x - tip.x || 1) * (30 + this.rand() * 45)), (b.vy -= 40 + this.rand() * 50);
        this.held = g.aim > 0 ? g.body : null;
        this.outcome = null;
        this.ask(g);
      }
    } else if (this.phase === 'close') {
      this.open = Math.max(0, this.open - dt * 4);
      this.wait -= dt;
      // Closed, and the answer is in.
      if (this.wait <= 0 && this.outcome) {
        if (this.outcome === 'air') {
          if (this.held) (this.held.vx += (this.rand() - 0.5) * 120), (this.held.vy -= 60);
          this.held = null;
        } else if (this.held) this.held.held = true;
        this.phase = 'lift';
        this.on('closed');
      }
    } else if (this.phase === 'lift') {
      this.cable -= (this.held ? 92 : 170) * dt;
      const up = 1 - (this.cable - REST) / (FLOOR - RAIL - REST);
      if (this.held && this.outcome === 'slip') {
        const near = Math.max(0, 1 - Math.max(0, this.slipAt - up) / 0.22);
        if (near > 0 && this.strain === 0) this.on('near');
        this.strain = near;
        if (up >= this.slipAt) this.letGo('slip');
      }
      if (this.held && this.scare) {
        const near = Math.max(0, 1 - Math.abs(this.scare - up) / 0.2) * 0.9;
        if (near > 0 && this.strain === 0) this.on('near');
        this.strain = near;
      }
      if (this.cable <= REST) {
        this.strain = 0;
        this.cable = REST;
        // So close: some fall only up here.
        if (this.held && this.outcome === 'slip') this.letGo('slip');
        this.phase = this.held ? 'carry' : 'back';
        this.wait = 0.25;
      }
    } else if (this.phase === 'carry') {
      const to = 42;
      this.v += (Math.max(-1, Math.min(1, (to - this.x) / 26)) * 150 - this.v) * Math.min(1, dt * 7);
      this.x += this.v * dt;
      if (Math.abs(this.x - to) < 2.5 && Math.abs(this.v) < 26 && Math.abs(this.swing) < 0.2) (this.phase = 'release'), (this.wait = 0.55), this.letGo('out');
    } else if (this.phase === 'release') {
      this.open = Math.min(1, this.open + dt * 7);
      this.wait -= dt;
      if (this.wait <= 0) this.phase = 'back';
    } else {
      this.open = Math.min(1, this.open + dt * 3);
      this.v += (Math.max(-1, Math.min(1, (200 - this.x) / 26)) * 130 - this.v) * Math.min(1, dt * 8);
      this.x += this.v * dt;
      if (Math.abs(this.x - 200) < 6 && this.open === 1) (this.phase = 'aim'), (this.outcome = null), this.on('ready');
    }

    // The cable is a pendulum, pushed by the trolley, calmer while it goes down.
    const push = dt ? (this.v - was) / dt : 0;
    const calm = this.phase === 'drop' || this.phase === 'close' ? 7 : 1.5;
    this.spin += (-(GRAVITY * 0.55 * Math.sin(this.swing)) / Math.max(60, this.cable) - (push / Math.max(90, this.cable + 40)) * 0.55 - this.spin * calm) * dt;
    if (this.strain) this.spin += (this.rand() - 0.5) * this.strain * 26 * dt * 10;
    this.swing = Math.max(-0.9, Math.min(0.9, this.swing + this.spin * dt));

    if (this.held?.held) {
      const t = this.tip();
      this.held.x = t.x + (this.strain ? (this.rand() - 0.5) * this.strain * 5 : 0);
      this.held.y = t.y + R * 0.95 + this.strain * 7;
      this.held.a += (this.swing * 0.8 - this.held.a) * Math.min(1, dt * 8);
    }
    this.settle(dt);
  }

  private letGo(how: 'slip' | 'out'): void {
    const b = this.held;
    if (!b) return;
    (b.held = false), (b.vx = Math.cos(this.swing) * this.spin * 30), (b.vy = 0), (b.va = (this.rand() - 0.5) * 6);
    this.held = null;
    this.strain = 0;
    if (how === 'slip') this.on('slip', b);
  }

  /** Falling, rolling and pushing each other apart. */
  private settle(dt: number): void {
    const drag = 1 - Math.min(1, dt * 1.6);
    for (const b of this.bodies) {
      if (b.held) continue;
      b.vy += GRAVITY * dt;
      (b.vx *= drag), (b.va *= 1 - Math.min(1, dt * 3));
      (b.x += b.vx * dt), (b.y += b.vy * dt), (b.a += b.va * dt);
    }
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < this.bodies.length; i++)
        for (let j = i + 1; j < this.bodies.length; j++) {
          const p = this.bodies[i]!, q = this.bodies[j]!;
          if (p.held || q.held) continue;
          const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 0.01, gap = R * 1.82 - d;
          if (gap <= 0) continue;
          const nx = dx / d, ny = dy / d;
          (p.x -= (nx * gap) / 2), (p.y -= (ny * gap) / 2), (q.x += (nx * gap) / 2), (q.y += (ny * gap) / 2);
          const speed = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
          if (speed < 0) {
            const k = -speed * 0.56;
            (p.vx -= nx * k), (p.vy -= ny * k), (q.vx += nx * k), (q.vy += ny * k);
            const roll = ((q.vx - p.vx) * -ny + (q.vy - p.vy) * nx) * 0.004;
            (p.va += roll), (q.va += roll);
          }
        }
      for (const b of this.bodies) {
        if (b.held) continue;
        if (b.x > RIGHT - R) (b.x = RIGHT - R), (b.vx = -Math.abs(b.vx) * 0.25);
        // In the chute it goes all the way down; on the other side the low wall keeps it in.
        const inside = b.x < CHUTE;
        if (inside) {
          if (b.x < LEFT + 20) b.x = LEFT + 20;
          if (b.x > CHUTE - 20) b.x = CHUTE - 20;
        } else if (b.x < CHUTE + R) (b.x = CHUTE + R), (b.vx = Math.abs(b.vx) * 0.25);
        if (!inside && b.y > FLOOR - R) {
          b.y = FLOOR - R;
          b.vy = b.vy > 90 ? -b.vy * 0.22 : 0;
          b.vx *= 0.9;
          b.va = b.va * 0.8 + b.vx * 0.004;
          // Dolls would rather sit than stand on their heads.
          b.a *= 0.97;
        }
      }
    }
    const gone = this.bodies.filter((b) => b.y > H + R);
    if (gone.length) {
      this.bodies = this.bodies.filter((b) => b.y <= H + R);
      gone.forEach((b) => this.on('out', b));
    }
  }
}
