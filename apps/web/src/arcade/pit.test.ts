import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { HALF_X, HALF_Z, HOLE_X, HOLE_Z, Pit, type Load, type PitEvent, type Thing } from './pit';

const LOAD: readonly Load[] = [...Array.from({ length: 8 }, () => ({ kind: 'box' }) as const), { kind: 'capsule', rarity: 'common', slot: 0 }, { kind: 'capsule', rarity: 'epic', slot: 1 }, { kind: 'capsule', rarity: 'rare', slot: 2 }];
const NEED = 0.52;
const make = (seed: string, rule?: 'hold' | 'slip') => {
  const rng = createRng(`pit:${seed}`), log: { e: PitEvent; t?: Thing }[] = [];
  let grip = -1, got: Thing | null = null;
  const p: Pit = new Pit(LOAD, (e, t) => log.push({ e, t }), (g) => ((grip = g.grip), (got = g.thing), p.decide(!g.thing ? 'air' : (rule ?? (g.grip >= NEED ? 'hold' : 'slip')), NEED)), () => rng.next());
  const run = (sec: number, each?: () => void) => {
    for (let t = 0; t < sec; t += 1 / 60) each?.(), p.step(1 / 60);
  };
  /** Flies the trolley as a hand on a stick would, to within a hair. */
  const steer = (x: number, z: number, sec = 3) => run(sec, () => (p.stick = { x: Math.max(-1, Math.min(1, (x - p.x) * 2)), z: Math.max(-1, Math.min(1, (z - p.z) * 2)) }));
  const top = () => [...p.things].sort((a, b) => b.body.position.y - a.body.position.y)[0]!;
  const go = () => (p.drop(), run(16));
  return { p, log, run, steer, top, go, grip: () => grip, got: () => got as Thing | null };
};
const inside = (t: Thing) => Math.abs(t.body.position.x) < HALF_X && Math.abs(t.body.position.z) < HALF_Z && t.body.position.y > 0 && !(t.body.position.x < HOLE_X - 0.05 && t.body.position.z > HOLE_Z + 0.05);

describe('behind the glass', () => {
  it('the heap settles inside, away from the hole, and lies still', () => {
    for (const s of ['a', 'b', 'c', 'd']) {
      const { p, run } = make(s);
      run(2);
      expect(p.things).toHaveLength(LOAD.length);
      for (const t of p.things) expect(inside(t), `${s} ${t.key}`).toBe(true), expect(t.body.velocity.length()).toBeLessThan(0.3);
    }
  });
  it('right over the middle and still, the grip holds and it comes out of the hole', () => {
    let held = 0;
    for (const s of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const t = make(s), it = t.top();
      t.steer(it.body.position.x, it.body.position.z, 5);
      t.go();
      if (t.grip() < NEED) continue;
      held++;
      expect(t.log.find((l) => l.e === 'out')?.t?.key, s).toBe(t.got()!.key);
      expect(t.p.things).toHaveLength(LOAD.length - 1);
      expect(t.p.phase).toBe('aim');
    }
    expect(held).toBeGreaterThanOrEqual(5);
  });
  it('off to the side the grip is worse, and dropping in full swing misses the spot', () => {
    const near = make('x'), far = make('x');
    const it0 = near.top().body.position;
    near.steer(it0.x, it0.z, 5), near.go();
    far.steer(it0.x + 0.42, it0.z, 5), far.go();
    expect(far.grip()).toBeLessThan(near.grip() - 0.15);
    const swung = make('x');
    swung.steer(-1.5, it0.z, 3);
    swung.run(1.2, () => (swung.p.stick = { x: 1, z: 0 }));
    expect(Math.abs(swung.p.leanX)).toBeGreaterThan(0.02);
  });
  it('a poor grip lets it fall back on the heap, with a struggle first, never down the hole', () => {
    const t = make('g', 'slip');
    for (let i = 0; i < 6; i++) {
      const it = t.top().body.position;
      t.steer(it.x, it.z), t.go();
      t.run(2);
      for (const x of t.p.things) expect(inside(x)).toBe(true);
    }
    expect(t.log.some((l) => l.e === 'strain')).toBe(true);
    expect(t.log.some((l) => l.e === 'slip')).toBe(true);
    expect(t.log.some((l) => l.e === 'out')).toBe(false);
    expect(t.p.things).toHaveLength(LOAD.length);
  });
  it('the whole machine can be emptied, one by one', () => {
    const t = make('all', 'hold');
    for (let i = 0; i < 40 && t.p.things.length; i++) {
      const it = t.top().body.position;
      t.steer(it.x, it.z, 3), t.go();
    }
    expect(t.p.things).toHaveLength(0);
  }, 60_000);
  it('nothing is left hanging in the air when what it leaned on is gone', () => {
    for (const s of ['f1', 'f2', 'f3']) {
      const t = make(s, 'hold');
      for (let i = 0; i < 4; i++) {
        // From below the top: others lean on it.
        const it = [...t.p.things].sort((a, b) => b.body.position.y - a.body.position.y)[Math.min(2, t.p.things.length - 1)]!.body.position;
        t.steer(it.x, it.z, 3), t.go(), t.run(1.5);
        const was = t.p.things.map((x) => x.body.position.y);
        for (const x of t.p.things) x.body.wakeUp();
        t.run(1);
        t.p.things.forEach((x, n) => expect(was[n]! - x.body.position.y, `${s} ${i}`).toBeLessThan(0.06));
      }
    }
  }, 60_000);
  it('says which way the middle was', () => {
    let grab: { dx: number; dz: number } | null = null;
    const p: Pit = new Pit([{ kind: 'gold' }], () => undefined, (g) => ((grab = g), p.decide('slip', 0.5)), () => 0.5);
    const at = p.things[0]!.body.position;
    for (let i = 0; i < 300; i++) (p.stick = { x: Math.max(-1, Math.min(1, (at.x - 0.3 - p.x) * 2)), z: Math.max(-1, Math.min(1, (at.z + 0.25 - p.z) * 2)) }), p.step(1 / 60);
    p.drop();
    for (let i = 0; i < 200; i++) p.step(1 / 60);
    expect(grab!.dx).toBeGreaterThan(0.15);
    expect(grab!.dz).toBeLessThan(-0.1);
  });
  it('a slow phone loses nobody', () => {
    const t = make('slow');
    for (let i = 0; i < 200; i++) t.p.step(0.2);
    expect(t.p.things.every(inside)).toBe(true);
  });
});
