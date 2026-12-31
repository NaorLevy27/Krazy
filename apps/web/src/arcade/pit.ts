import { Body, Box, ContactMaterial, Material, Quaternion, SAPBroadphase, Sphere, Vec3, World } from 'cannon-es';

/*
 * What goes on behind the glass, in three dimensions and with no picture in it. Boxes and
 * capsules lie in a heap; a claw hangs from a trolley that moves sideways and in depth, and
 * swings like the weight it is. How well it closes on something is measured, never drawn by lot:
 * how near the middle, how level the thing lies, how still the claw was. A poor grip gives way on
 * the way up, a little at a time and then all at once.
 *
 * x: right, y: up, z: towards the player.
 */
export const HALF_X = 2.5, HALF_Z = 1.75, RAIL_Y = 6.1;
/** The hole, in the near left corner, behind a low wall. */
export const HOLE_X = -1.15, HOLE_Z = 0.45, LIP = 1.05;
const OUT = { x: (-HALF_X + HOLE_X) / 2, z: (HALF_Z + HOLE_Z) / 2 };
export const SIDE = 1.04, TALL = 0.86, BALL = 0.5;
const REST = 1.1, STEP = 1 / 120, GRAVITY = 16;
const WALLS = 1, PILE = 2, CLAW = 4, GUARD = 8, LOOSE = WALLS | PILE | CLAW | GUARD;

export type Kind = 'box' | 'gold' | 'capsule';
export interface Thing {
  readonly key: number;
  readonly kind: Kind;
  /** A capsule's rarity and its place in the filling. */
  readonly rarity?: string;
  readonly slot?: number;
  readonly body: Body;
  held: boolean;
}
export interface Load {
  readonly kind: Kind;
  readonly rarity?: string;
  readonly slot?: number;
}
export type Phase = 'aim' | 'drop' | 'close' | 'lift' | 'carry' | 'release' | 'back';
export type PitEvent = 'bump' | 'closed' | 'strain' | 'slip' | 'out' | 'ready' | 'thud';
export interface Grab {
  readonly thing: Thing | null;
  readonly grip: number;
  /** Where its middle was from the claw, how level it lay and how still the claw was: what to do better. */
  readonly dx: number;
  readonly dz: number;
  readonly level: number;
  readonly still: number;
}
type Outcome = 'hold' | 'slip' | 'air';

export class Pit {
  readonly world = new World({ gravity: new Vec3(0, -GRAVITY, 0), allowSleep: true });
  things: Thing[] = [];
  phase: Phase = 'aim';
  /** The trolley, and how fast it goes. */
  x = 0.4;
  z = 0;
  private vx = 0;
  private vz = 0;
  /** The cable, and how far it leans each way. */
  cable = REST;
  leanX = 0;
  leanZ = 0;
  private wx = 0;
  private wz = 0;
  /** Prongs: 1 open, 0 shut. */
  open = 1;
  /** The stick: both from -1 to 1. */
  stick = { x: 0, z: 0 };
  held: Thing | null = null;
  /** The grip on what is held, and how far it has slid out of the prongs, 0 to 1. */
  grip = 0;
  slide = 0;
  /** Time runs slower when it is about to fall. */
  pace = 1;
  private outcome: Outcome | null = null;
  private slipAt = 0;
  private scare = 0;
  private wait = 0;
  private next = 1;
  private left = 0;
  private hush = 0;
  private quiet = true;
  private falling: Thing | null = null;
  private strained = false;
  private readonly offset = new Vec3();
  private readonly prongs: Body[] = [];

  constructor(
    load: readonly Load[],
    private readonly on: (e: PitEvent, thing?: Thing) => void,
    private readonly ask: (g: Grab) => void,
    private readonly rand: () => number = Math.random,
  ) {
    const stuff = new Material('stuff'), wall = new Material('wall');
    this.world.addContactMaterial(new ContactMaterial(stuff, stuff, { friction: 0.45, restitution: 0.05 }));
    this.world.addContactMaterial(new ContactMaterial(stuff, wall, { friction: 0.35, restitution: 0.08 }));
    this.world.broadphase = new SAPBroadphase(this.world);
    this.stuff = stuff;
    const solid = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, group = WALLS) => {
      const b = new Body({ mass: 0, material: wall, shape: new Box(new Vec3(hx, hy, hz)), position: new Vec3(cx, cy, cz), collisionFilterGroup: group, collisionFilterMask: PILE });
      this.world.addBody(b);
      return b;
    };
    // The floor, with a hole in the near left corner.
    solid((HOLE_X + HALF_X) / 2 + 0.5, -0.5, 0, (HALF_X - HOLE_X) / 2 + 0.5, 0.5, HALF_Z + 1);
    solid(OUT.x - 0.5, -0.5, (HOLE_Z - HALF_Z) / 2 - 0.5, (HOLE_X + HALF_X) / 2 + 0.5, 0.5, (HOLE_Z + HALF_Z) / 2 + 0.5);
    for (const s of [-1, 1]) solid(s * (HALF_X + 0.5), 4, 0, 0.5, 8, HALF_Z + 1), solid(0, 4, s * (HALF_Z + 0.5), HALF_X + 1, 8, 0.5);
    // Its lip, on the two open sides, and an unseen wall above it: things go out only when they are let go there.
    solid(HOLE_X - 0.05, LIP / 2, OUT.z, 0.05, LIP / 2, (HALF_Z - HOLE_Z) / 2);
    solid(OUT.x, LIP / 2, HOLE_Z + 0.05, (HOLE_X + HALF_X) / 2, LIP / 2, 0.05);
    solid(OUT.x - 0.1, 4 + LIP, OUT.z + 0.1, (HOLE_X + HALF_X) / 2 + 0.1, 4, (HALF_Z - HOLE_Z) / 2 + 0.1, GUARD);
    for (let i = 0; i < 3; i++) {
      const p = new Body({ mass: 0, type: Body.KINEMATIC, shape: new Sphere(0.09), position: new Vec3(0, 20 + i, 0), collisionFilterGroup: CLAW, collisionFilterMask: 0 });
      this.prongs.push(p);
      this.world.addBody(p);
    }
    // Poured in a few at a time, and settled before anyone looks.
    const spots = [[0.3, -0.9], [1.6, -0.8], [-1, -0.9], [0.5, 0.5], [1.7, 0.6], [1, -0.2], [-0.4, -0.4], [1.2, 0.9], [0.2, 0], [1.9, 0], [0.9, -1]] as const;
    load.forEach((l, i) => {
      const [x, z] = l.kind === 'gold' ? [0.8, 0] : spots[i % spots.length]!;
      this.add(l, x + (rand() - 0.5) * 0.2, 0.7 + Math.floor(i / 3) * 1.15, z + (rand() - 0.5) * 0.2);
      for (let n = 0; n < 24; n++) this.world.step(STEP);
    });
    for (let n = 0; n < 420; n++) this.world.step(STEP);
    this.quiet = false;
  }
  private readonly stuff: Material;

  add(l: Load, x = 0.5 + this.rand(), y = RAIL_Y - 1.2, z = (this.rand() - 0.5) * 1.6): Thing {
    const ball = l.kind === 'capsule';
    const body = new Body({ mass: ball ? 0.7 : 1, material: this.stuff, shape: ball ? new Sphere(BALL) : new Box(new Vec3(SIDE / 2, TALL / 2, SIDE / 2)), position: new Vec3(x, y, z), linearDamping: 0.12, angularDamping: ball ? 0.45 : 0.25, allowSleep: true, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.4, collisionFilterGroup: PILE, collisionFilterMask: LOOSE });
    body.quaternion.setFromEuler((this.rand() - 0.5) * 0.16, this.rand() * Math.PI, (this.rand() - 0.5) * 0.16);
    const t: Thing = { key: this.next++, ...l, body, held: false };
    body.addEventListener('collide', (e: { contact: { getImpactVelocityAlongNormal(): number } }) => {
      if (this.quiet || this.hush > 0 || Math.abs(e.contact.getImpactVelocityAlongNormal()) < 1.6) return;
      this.hush = 0.12;
      this.on('thud');
    });
    this.things.push(t);
    this.world.addBody(body);
    return t;
  }

  /** The hub of the claw: where the prongs meet. */
  hub(): { x: number; y: number; z: number } {
    const flat = Math.cos(this.leanX) * Math.cos(this.leanZ);
    return { x: this.x + Math.sin(this.leanX) * this.cable, y: RAIL_Y - flat * this.cable, z: this.z + Math.sin(this.leanZ) * this.cable };
  }
  /** What is below the hub, how high its top is, and how far from its middle the claw would come down. */
  below(): { readonly thing: Thing | null; readonly top: number; readonly off: number } {
    const h = this.hub();
    let thing: Thing | null = null, top = 0, off = 1;
    for (const t of this.things) {
      if (t.held) continue;
      const p = t.body.position, d = Math.hypot(p.x - h.x, p.z - h.z), reach = t.kind === 'capsule' ? BALL * 1.15 : SIDE * 0.62;
      if (d > reach) continue;
      if (t.body.aabbNeedsUpdate) t.body.updateAABB();
      const y = t.body.aabb.upperBound.y;
      if (y > top) (thing = t), (top = y), (off = d / reach);
    }
    return { thing, top, off };
  }
  drop(): boolean {
    if (this.phase !== 'aim') return false;
    (this.phase = 'drop'), (this.stick = { x: 0, z: 0 });
    return true;
  }
  /** The answer to `ask`. `need`: the grip it takes; how far short it fell says when it gives. */
  decide(outcome: Outcome, need = 0.5): void {
    this.outcome = outcome;
    const spare = this.grip - need;
    this.slipAt = outcome === 'slip' ? Math.max(0.25, Math.min(0.92, 0.95 + spare * 1.6)) : 0;
    // Held, but only just: it slides, and stays.
    this.scare = outcome === 'hold' && spare < 0.13 ? 0.55 + this.rand() * 0.2 : 0;
  }

  step(dt: number): void {
    this.left += Math.min(dt, 0.05) * this.pace;
    while (this.left >= STEP) (this.left -= STEP), this.tick(STEP);
  }

  private tick(dt: number): void {
    const wasX = this.vx, wasZ = this.vz;
    this.hush -= dt;
    const go = (tx: number, tz: number, k: number) => ((this.vx += (tx - this.vx) * Math.min(1, dt * k)), (this.vz += (tz - this.vz) * Math.min(1, dt * k)));
    const to = (x: number, z: number, speed: number) => {
      const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz) || 1, s = Math.min(1, d / 0.55) * speed;
      go((dx / d) * s, (dz / d) * s, 5);
      return d;
    };
    if (this.phase === 'aim') {
      // Heavy: it gathers speed, and doesn't stop at once.
      go(this.stick.x * 2.5, this.stick.z * 2.1, this.stick.x || this.stick.z ? 4.2 : 5.5);
    } else if (this.phase === 'drop') {
      go(0, 0, 14);
      this.cable += 3.6 * dt;
      const h = this.hub(), b = this.below();
      if (h.y - 0.34 <= Math.max(b.top, 0.08)) {
        this.phase = 'close';
        this.wait = 0.5;
        const still = Math.max(0, 1 - Math.hypot(this.wx, this.wz) * 0.28);
        const level = b.thing ? levelOf(b.thing) : 0;
        this.held = b.thing;
        // Nearness counts most, then how level it lies, then how still the claw was.
        this.grip = b.thing ? Math.max(0.02, (1 - b.off ** 1.5) * 0.7 + level * 0.18 + still * 0.12) * (b.off > 0.94 ? 0.3 : 1) : 0;
        this.outcome = null;
        this.on('bump');
        this.ask({ thing: b.thing, grip: this.grip, dx: b.thing ? b.thing.body.position.x - h.x : 0, dz: b.thing ? b.thing.body.position.z - h.z : 0, level, still });
      }
    } else if (this.phase === 'close') {
      go(0, 0, 14);
      this.open = Math.max(this.held ? 0.3 : 0, this.open - dt * 2.6);
      this.wait -= dt;
      if (this.wait <= 0 && this.outcome) {
        if (this.outcome === 'air') this.held = null;
        const t = this.held;
        if (t) {
          t.held = true;
          this.slide = 0;
          this.strained = false;
          t.body.collisionFilterMask = PILE | WALLS;
          t.body.allowSleep = false;
          t.body.wakeUp();
          const h = this.hub();
          this.offset.set(t.body.position.x - h.x, 0, t.body.position.z - h.z);
        }
        for (const o of this.things) o.body.wakeUp();
        this.phase = 'lift';
        this.on('closed');
      }
    } else if (this.phase === 'lift') {
      go(0, 0, 8);
      this.cable -= (this.held ? 1.55 : 2.9) * dt;
      if (!this.held) this.open = Math.min(1, this.open + dt);
      const up = 1 - (this.cable - REST) / (RAIL_Y - REST - 0.4);
      if (this.held && this.outcome === 'slip') this.struggle(Math.min(1, Math.max(0, 1 - (this.slipAt - up) / 0.4)), up >= this.slipAt, dt);
      else if (this.held && this.scare) this.struggle(Math.max(0, 1 - Math.abs(this.scare - up) / 0.17) * 0.78, false, dt);
      if (this.cable <= REST) {
        this.cable = REST;
        if (this.held && this.outcome === 'slip') this.letGo('slip');
        this.pace = 1;
        this.phase = this.held ? 'carry' : 'back';
      }
    } else if (this.phase === 'carry') {
      const d = to(OUT.x, OUT.z, 2);
      const p = this.held!.body.position;
      if (d < 0.08 && Math.hypot(p.x - OUT.x, p.z - OUT.z) < 0.16) (this.phase = 'release'), (this.wait = 0.6), this.letGo('out');
    } else if (this.phase === 'release') {
      go(0, 0, 8);
      this.open = Math.min(1, this.open + dt * 6);
      this.wait -= dt;
      if (this.wait <= 0) this.phase = 'back';
    } else {
      this.open = Math.min(1, this.open + dt * 3);
      if (to(0.4, 0, 2.2) < 0.1 && this.open === 1) (this.phase = 'aim'), (this.outcome = null), this.on('ready');
    }
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const maxX = HALF_X - 0.45, maxZ = HALF_Z - 0.45;
    if (Math.abs(this.x) > maxX) (this.x = Math.sign(this.x) * maxX), (this.vx *= -0.15);
    if (Math.abs(this.z) > maxZ) (this.z = Math.sign(this.z) * maxZ), (this.vz *= -0.15);

    // A weight on a cable: pushed by the trolley, pulled back by its own weight, and slow to calm.
    const calm = this.phase === 'close' ? 6 : this.phase === 'drop' ? 1.7 : this.held ? 1.5 : 1.15;
    const length = this.cable + 0.5;
    const pull = (lean: number, w: number, a: number) => w + (-(GRAVITY * 0.62 * Math.sin(lean)) / length - (a * Math.cos(lean)) / length - w * calm) * dt;
    this.wx = pull(this.leanX, this.wx, (this.vx - wasX) / dt);
    this.wz = pull(this.leanZ, this.wz, (this.vz - wasZ) / dt);
    this.leanX = Math.max(-0.7, Math.min(0.7, this.leanX + this.wx * dt));
    this.leanZ = Math.max(-0.7, Math.min(0.7, this.leanZ + this.wz * dt));

    // Whatever leaned on what is taken out falls at once: a sleeping box would stay in the air.
    if (this.phase !== 'aim' && this.phase !== 'drop') for (const t of this.things) if (t.body.sleepState) t.body.wakeUp();
    this.carry(dt);
    this.placeProngs();
    this.world.step(STEP);
    this.leave();
  }

  /** It slides down between the prongs, tilts to its heavy side, and shakes. */
  private struggle(k: number, gives: boolean, dt: number): void {
    this.slide = k;
    if (k > 0.05 && !this.strained) (this.strained = true), this.on('strain');
    this.pace = k > 0.62 ? 0.42 : 1;
    this.wx += (this.rand() - 0.5) * k * 16 * dt;
    this.wz += (this.rand() - 0.5) * k * 16 * dt;
    if (gives) this.letGo('slip');
  }

  /** Whatever is held hangs under the hub with its own weight: it follows, lags and turns. */
  private carry(dt: number): void {
    const t = this.held;
    if (!t?.held) return;
    const h = this.hub(), b = t.body, size = t.kind === 'capsule' ? BALL : TALL / 2;
    // The prongs draw it to the middle.
    const drawn = Math.min(1, dt * 3);
    (this.offset.x -= this.offset.x * drawn * 0.8), (this.offset.z -= this.offset.z * drawn * 0.8);
    const to = new Vec3(h.x + this.offset.x, h.y - 0.3 - size - this.slide * 0.3, h.z + this.offset.z);
    const v = to.vsub(b.position).scale(22);
    const top = v.length();
    if (top > 9) v.scale(9 / top, v);
    b.velocity.copy(v);
    // Level, leaning with the swing, and to one side as it slides out.
    // On the way to the hole it is turned square with it.
    const now = yaw(b.quaternion), square = Math.round(now / (Math.PI / 2)) * (Math.PI / 2);
    const want = new Quaternion().setFromEuler(this.leanZ * 0.9 + this.slide * 0.5, this.phase === 'carry' ? square : now, -this.leanX * 0.9 - this.slide * 0.42);
    const diff = want.mult(b.quaternion.inverse());
    if (diff.w < 0) diff.set(-diff.x, -diff.y, -diff.z, -diff.w);
    b.angularVelocity.set(diff.x * 18, diff.y * 6, diff.z * 18);
  }

  private placeProngs(): void {
    const h = this.hub(), solid = this.phase === 'drop' || (this.phase === 'close' && this.wait > 0.1);
    this.prongs.forEach((p, i) => {
      const a = (i * Math.PI * 2) / 3 + Math.PI / 6, r = 0.3 + this.open * 0.42;
      const x = h.x + Math.cos(a) * r, y = h.y - 0.42 - (1 - this.open) * 0.1, z = h.z + Math.sin(a) * r;
      p.collisionFilterMask = solid ? PILE : 0;
      // It moves by its speed, so it shoves things and never appears inside one.
      if (solid) p.velocity.set((x - p.position.x) / STEP, (y - p.position.y) / STEP, (z - p.position.z) / STEP);
      else p.velocity.set(0, 0, 0), p.position.set(x, y, z);
      if (p.velocity.length() > 12) p.velocity.set(0, 0, 0), p.position.set(x, y, z);
    });
  }

  private letGo(how: 'slip' | 'out'): void {
    const t = this.held;
    if (!t) return;
    t.held = false;
    t.body.allowSleep = true;
    // Straight down the hole: nothing it could jam on.
    if (how === 'out') (this.falling = t), (t.body.collisionFilterMask = 0), t.body.velocity.set(0, -0.5, 0), t.body.angularVelocity.set((this.rand() - 0.5) * 0.6, 0, (this.rand() - 0.5) * 0.6);
    else {
      t.body.collisionFilterMask = LOOSE;
      t.body.velocity.set(0.5 + this.rand() * 0.4, -0.3, -0.3);
      // Never out of the hole by accident.
      if (t.body.position.x < HOLE_X + 0.7 && t.body.position.z > HOLE_Z - 0.7) t.body.position.x = HOLE_X + 0.7;
    }
    this.held = null;
    this.slide = 0;
    this.pace = 1;
    if (how === 'slip') this.on('slip', t);
  }

  private leave(): void {
    for (const t of [...this.things]) {
      const p = t.body.position;
      const out = p.y < -1.6, lost = Math.abs(p.x) > HALF_X + 1 || Math.abs(p.z) > HALF_Z + 1 || p.y > RAIL_Y + 3;
      if (!out && !lost) continue;
      if (t === this.falling) {
        this.falling = null;
        this.things = this.things.filter((o) => o !== t);
        this.world.removeBody(t.body);
        this.on('out', t);
      } else p.set(0.8, 3, 0), t.body.velocity.setZero(), t.body.angularVelocity.setZero();
    }
  }
}

/** 1: lying flat on a face; 0: on an edge. A ball is always as good. */
function levelOf(t: Thing): number {
  if (t.kind === 'capsule') return 0.9;
  const up = t.body.quaternion.inverse().vmult(new Vec3(0, 1, 0));
  const best = Math.max(Math.abs(up.x), Math.abs(up.y), Math.abs(up.z));
  return Math.max(0, (best - 0.72) / 0.28);
}
function yaw(q: Quaternion): number {
  return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x));
}
