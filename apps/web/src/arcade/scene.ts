import Matter from 'matter-js';

/*
 * What goes on behind the glass, with no pixels in it. The boxes are solid: they stack on their
 * sides, lean, tumble and shove each other. The claw hangs on a cable that swings when it is
 * pushed about, its prongs push whatever is in their way, and a box it holds hangs from it with
 * all its weight. Whether a box is held is decided outside, the moment the claw closes, and is
 * played out here.
 */
export const W = 320, H = 400;
export const RAIL = 40, FLOOR = 372, LEFT = 10, RIGHT = 310;
/** The chute, on the left, behind a low wall. */
export const CHUTE = 74, WALL = 292;
/** A box, side to side and top to bottom. */
export const BW = 46, BH = 39;
const REST = 46, SPEED = 140, GRAVITY = 1000, STEP = 1 / 120;
/** From the claw's hub down to where the prongs close, and to the top of a box they hold. */
const REACH = 13, GRIP = 9;

export interface Body {
  readonly key: number;
  readonly doll: number;
  readonly m: Matter.Body;
  held: boolean;
}
export type Phase = 'aim' | 'drop' | 'close' | 'lift' | 'carry' | 'release' | 'back';
export type SceneEvent = 'bump' | 'closed' | 'slip' | 'near' | 'out' | 'ready' | 'thud';
export interface Grab {
  readonly body: Body | null;
  /** 1 right over the middle, 0 at the edge or beside it. */
  readonly aim: number;
}
type Outcome = 'hold' | 'slip' | 'air';
const PILE = 0x0002, WALLS = 0x0001, CLAW = 0x0004, GUARD = 0x0008;
const LOOSE = WALLS | PILE | CLAW | GUARD;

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
  /** Prongs: 1 open, 0 shut. Around a box they stop at its sides. */
  open = 1;
  /** Shaking under a box about to fall, 0 to 1. */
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
  private rest = 0;
  private readonly engine = Matter.Engine.create({ positionIterations: 10, velocityIterations: 8, constraintIterations: 4 });
  private readonly prongs: readonly [Matter.Body, Matter.Body];
  /** On its way out of the chute. */
  private falling: Body | null = null;
  private rope: Matter.Constraint | null = null;
  private quiet = true;

  constructor(
    dolls: readonly number[],
    private readonly on: (e: SceneEvent, body?: Body) => void,
    private readonly ask: (g: Grab) => void,
    private readonly rand: () => number = Math.random,
  ) {
    this.engine.gravity.y = 1;
    const wall = (x: number, y: number, w: number, h: number) => Matter.Bodies.rectangle(x + w / 2, y + h / 2, w, h, { isStatic: true, friction: 0.5, collisionFilter: { category: WALLS } });
    const prong = () => Matter.Bodies.rectangle(-200, -200, 5, 11, { isStatic: true, friction: 0.1, collisionFilter: { category: CLAW, mask: 0 } });
    this.prongs = [prong(), prong()];
    Matter.Composite.add(this.engine.world, [
      wall(CHUTE, FLOOR, W, 60),
      wall(RIGHT, -400, 60, H + 460),
      wall(LEFT - 60, -400, 60, H + 560),
      // The low wall of the chute, slanted on top so nothing comes to rest there.
      Matter.Bodies.fromVertices(CHUTE, WALL + (H - WALL) / 2 + 2, [[{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 5, y: H - WALL + 40 }, { x: -3, y: H - WALL + 40 }, { x: -3, y: 5 }]], { isStatic: true, friction: 0.05, collisionFilter: { category: WALLS } }),
      // Unseen, over the wall of the chute: a box goes out only when the claw lets it go there.
      Matter.Bodies.rectangle(CHUTE - 1, WALL / 2 - 200, 6, WALL + 400, { isStatic: true, friction: 0, collisionFilter: { category: GUARD } }),
      ...this.prongs,
    ]);
    Matter.Events.on(this.engine, 'collisionStart', (e) => {
      if (this.quiet) return;
      const hard = e.pairs.some((p) => p.collision.depth > 1.1);
      if (hard && this.rest <= 0) (this.rest = 0.18), this.on('thud');
    });
    // Rows from the floor up, a little crooked, and settled before anyone looks.
    const across = Math.floor((RIGHT - CHUTE - 6) / (BW + 1.5));
    dolls.forEach((d, i) => this.add(d, CHUTE + 8 + BW / 2 + (i % across) * (BW + 1.5) + (Math.floor(i / across) % 2) * 17, FLOOR - BH / 2 - Math.floor(i / across) * (BH + 6)));
    for (let i = 0; i < 200; i++) Matter.Engine.update(this.engine, STEP * 1000);
    this.quiet = false;
  }

  add(doll: number, x = CHUTE + BW + this.rand() * (RIGHT - CHUTE - 2 * BW), y = RAIL + 20): Body {
    const m = Matter.Bodies.rectangle(Math.min(RIGHT - BW / 2 - 1, x), y, BW, BH, { friction: 0.55, frictionStatic: 0.9, frictionAir: 0.012, restitution: 0.06, density: 0.0012, slop: 0.03, chamfer: { radius: 2 }, angle: (this.rand() - 0.5) * 0.12, collisionFilter: { category: PILE, mask: LOOSE } });
    const b: Body = { key: this.next++, doll, m, held: false };
    this.bodies.push(b);
    Matter.Composite.add(this.engine.world, m);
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
  /** What the claw would come down on: the first box a line from its hub meets. */
  under(): Grab {
    const { x } = this.tip();
    let best: Body | null = null, top = Infinity;
    for (const b of this.bodies) {
      if (b.held || b.m.position.x < CHUTE + 4) continue;
      const y = topAt(b.m, x);
      if (y !== null && y < top) (best = b), (top = y);
    }
    if (!best) {
      // Just past an edge the prongs still catch a corner, barely.
      for (const b of this.bodies) if (!b.held && b.m.position.x > CHUTE + 4 && Math.abs(b.m.position.x - x) < BW / 2 + 6 && b.m.bounds.min.y < top) (best = b), (top = b.m.bounds.min.y);
    }
    return { body: best, aim: best ? Math.max(0, 1 - Math.abs(best.m.position.x - x) / (BW / 2 + 6)) : 0 };
  }

  step(dt: number): void {
    // Small, even steps, so a slow phone gets the same pile as a fast one.
    this.left += Math.min(dt, 0.05);
    while (this.left >= STEP) (this.left -= STEP), this.tick(STEP);
  }
  private left = 0;

  private tick(dt: number): void {
    const was = this.v;
    this.rest -= dt;
    const low = CHUTE + 26, high = RIGHT - 24;
    if (this.phase === 'aim') {
      const pull = this.want !== null ? Math.max(-1, Math.min(1, (this.want - this.x) / 24)) : this.dir;
      this.v += (pull * SPEED - this.v) * Math.min(1, dt * 9);
      this.x += this.v * dt;
      if (this.x < low || this.x > high) (this.x = Math.max(low, Math.min(high, this.x))), (this.v = 0);
    } else if (this.phase === 'drop') {
      this.v *= 1 - Math.min(1, dt * 14);
      this.cable += 235 * dt;
      const tip = this.tip(), g = this.under();
      const floor = (g.body ? (topAt(g.body.m, tip.x) ?? g.body.m.bounds.min.y) : FLOOR) - GRIP;
      if (tip.y >= floor) {
        this.phase = 'close';
        this.wait = 0.4;
        this.on('bump');
        // The knock of the claw, felt through the pile.
        if (g.body) Matter.Body.applyForce(g.body.m, { x: tip.x, y: g.body.m.bounds.min.y }, { x: 0, y: 0.006 });
        this.held = g.aim > 0 ? g.body : null;
        this.outcome = null;
        this.ask(g);
      }
    } else if (this.phase === 'close') {
      this.open = Math.max(this.held && this.outcome !== 'air' ? 0.42 : 0, this.open - dt * 3.2);
      this.wait -= dt;
      // Shut, and the answer is in.
      if (this.wait <= 0 && this.outcome) {
        if (this.outcome === 'air') this.held = null;
        else if (this.held) {
          const b = this.held, tip = this.tip();
          b.held = true;
          b.m.collisionFilter.mask = WALLS | PILE;
          // It hangs by the middle of its top, wherever the prongs met it.
          this.rope = Matter.Constraint.create({ pointA: { x: tip.x, y: tip.y + GRIP }, bodyB: b.m, pointB: Matter.Vector.rotate({ x: 0, y: -BH / 2 }, b.m.angle), length: 0, stiffness: 0.22, damping: 0.12 });
          b.m.frictionAir = 0.05;
          Matter.Composite.add(this.engine.world, this.rope);
        }
        this.phase = 'lift';
        this.on('closed');
      }
    } else if (this.phase === 'lift') {
      this.cable -= (this.held ? 95 : 175) * dt;
      if (!this.held) this.open = Math.min(1, this.open + dt * 0.8);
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
      }
    } else if (this.phase === 'carry') {
      const to = 42;
      this.v += (Math.max(-1, Math.min(1, (to - this.x) / 30)) * 150 - this.v) * Math.min(1, dt * 6);
      this.x += this.v * dt;
      // Lets go once the box itself hangs over the chute, and not in the middle of a swing.
      if (Math.abs(this.x - to) < 3 && this.held && this.held.m.position.x < CHUTE - BW / 2 + 5 && this.held.m.position.x > LEFT + BW / 2 - 6 && Math.abs(this.held.m.velocity.x) < 0.45) (this.phase = 'release'), (this.wait = 0.55), this.letGo('out');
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
    const push = (this.v - was) / dt;
    const calm = this.phase === 'drop' || this.phase === 'close' ? 7 : this.held ? 2.4 : 1.5;
    this.spin += (-(GRAVITY * 0.55 * Math.sin(this.swing)) / Math.max(60, this.cable) - (push / Math.max(90, this.cable + 40)) * 0.55 - this.spin * calm) * dt;
    if (this.strain) this.spin += (this.rand() - 0.5) * this.strain * 11 * dt * 10;
    this.swing = Math.max(-0.9, Math.min(0.9, this.swing + this.spin * dt));

    const tip = this.tip();
    if (this.rope && this.held) {
      this.rope.pointA = { x: tip.x + (this.strain ? (this.rand() - 0.5) * this.strain * 3 : 0), y: tip.y + GRIP + this.strain * 5 };
      // Two prongs hold it level: it leans with the swing, and comes back.
      const lean = this.swing * -0.8 + (this.strain ? Math.sin(this.cable * 0.9) * 0.16 * this.strain : 0);
      Matter.Body.setAngularVelocity(this.held.m, this.held.m.angularVelocity * 0.9 + turn(lean - this.held.m.angle) * 0.02);
    }
    this.placeProngs(tip);
    Matter.Engine.update(this.engine, dt * 1000);
    this.gone();
  }

  /** The prongs are solid while they go down and close, so they push boxes out of the way. */
  private placeProngs(tip: { x: number; y: number }): void {
    const solid = this.phase === 'drop' || (this.phase === 'close' && this.wait > 0.12);
    this.prongs.forEach((p, i) => {
      const side = i ? 1 : -1, x = tip.x + side * (12 + this.open * 15), y = tip.y + REACH;
      p.collisionFilter.mask = solid ? PILE : 0;
      // Told how fast it moves, so that it shoves and doesn't appear inside a box.
      Matter.Body.setVelocity(p, { x: x - p.position.x, y: y - p.position.y });
      Matter.Body.setPosition(p, { x, y });
      Matter.Body.setAngle(p, side * -(0.15 + this.open * 0.3));
    });
  }

  private letGo(how: 'slip' | 'out'): void {
    const b = this.held;
    if (!b) return;
    if (this.rope) Matter.Composite.remove(this.engine.world, this.rope);
    this.rope = null;
    b.held = false;
    b.m.frictionAir = 0.012;
    if (how === 'out') (this.falling = b), Matter.Body.setVelocity(b.m, { x: 0, y: b.m.velocity.y });
    // A slip starts from one corner, and falls back to the pile.
    else (b.m.collisionFilter.mask = LOOSE), b.m.position.x < CHUTE + BW / 2 + 4 && Matter.Body.setPosition(b.m, { x: CHUTE + BW / 2 + 4, y: b.m.position.y }), Matter.Body.setAngularVelocity(b.m, (this.rand() < 0.5 ? -1 : 1) * (0.02 + this.rand() * 0.03));
    this.held = null;
    this.strain = 0;
    if (how === 'slip') this.on('slip', b);
  }

  private gone(): void {
    for (const b of [...this.bodies]) {
      const { x, y } = b.m.position;
      const lost = y < -300 || x < -40 || x > W + 40;
      if (y < H + BH && !lost) continue;
      this.bodies = this.bodies.filter((o) => o !== b);
      Matter.Composite.remove(this.engine.world, b.m);
      // Pushed over the wall by its neighbours: another one takes its place.
      if (b === this.falling) (this.falling = null), this.on('out', b);
      else this.add(b.doll);
    }
  }
}

const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The height of a body's upper side at `x`. Null when `x` is beside it. */
function topAt(m: Matter.Body, x: number): number | null {
  if (x < m.bounds.min.x || x > m.bounds.max.x) return null;
  let top = Infinity;
  const v = m.vertices;
  for (let i = 0; i < v.length; i++) {
    const a = v[i]!, b = v[(i + 1) % v.length]!;
    if ((a.x <= x && b.x >= x) || (b.x <= x && a.x >= x)) top = Math.min(top, Math.abs(b.x - a.x) < 0.01 ? Math.min(a.y, b.y) : a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y));
  }
  return Number.isFinite(top) ? top : null;
}
