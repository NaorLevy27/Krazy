import { createRng } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { BH, BW, CHUTE, FLOOR, H, RIGHT, Scene, type Body, type SceneEvent } from './scene';

const make = (answer: 'hold' | 'slip' | 'air', dolls = [0, 1, 2, 3, 4, 5, 0, 1, 2]) => {
  const rng = createRng(`scene:${answer}`), log: { e: SceneEvent; body?: Body }[] = [];
  let grab: { doll: number | null; aim: number } | null = null;
  const s: Scene = new Scene(dolls, (e, body) => log.push({ e, body }), (g) => ((grab = { doll: g.body?.doll ?? null, aim: g.aim }), s.decide(g.aim > 0 ? answer : 'air')), () => rng.next());
  const run = (sec: number) => {
    for (let t = 0; t < sec; t += 1 / 60) s.step(1 / 60);
  };
  return { s, log, run, grab: () => grab };
};
/** Steers over a doll nothing lies on. */
const over = (t: ReturnType<typeof make>) => {
  const top = [...t.s.bodies].sort((a, b) => a.m.position.y - b.m.position.y)[0]!;
  t.s.want = top.m.position.x;
  t.run(3);
  return top;
};

describe('behind the glass', () => {
  it('the pile settles inside, at rest, and no box is inside another', () => {
    const { s, run } = make('hold');
    run(1);
    for (const { m } of s.bodies) {
      expect(m.bounds.min.x).toBeGreaterThan(CHUTE - 1);
      expect(m.bounds.max.x).toBeLessThan(RIGHT + 1);
      expect(m.bounds.max.y).toBeLessThan(FLOOR + 1);
      expect(m.speed).toBeLessThan(0.1);
    }
    for (const p of s.bodies) for (const q of s.bodies) if (p !== q) expect(Math.abs(p.m.position.x - q.m.position.x) > BW - 3 || Math.abs(p.m.position.y - q.m.position.y) > BH - 3, `${p.key} ${q.key}`).toBe(true);
  });
  it('a box that hangs from the claw stays with it all the way up', () => {
    const t = make('hold');
    over(t);
    t.s.drop();
    let far = 0;
    for (let i = 0; i < 600; i++) {
      t.s.step(1 / 60);
      if (t.s.held?.held) far = Math.max(far, Math.hypot(t.s.held.m.position.x - t.s.tip().x, t.s.held.m.position.y - t.s.tip().y));
    }
    expect(far).toBeGreaterThan(10);
    expect(far).toBeLessThan(BH + 14);
  });
  it('a held box comes out of the chute, and the claw is ready for more', () => {
    const t = make('hold');
    const top = over(t);
    expect(t.s.drop()).toBe(true);
    t.run(14);
    expect(t.grab()!.doll).toBe(top.doll);
    expect(t.grab()!.aim).toBeGreaterThan(0.7);
    expect(t.log.find((x) => x.e === 'out')?.body?.key).toBe(top.key);
    expect(t.s.bodies.some((b) => b.key === top.key)).toBe(false);
    expect(t.s.phase).toBe('aim');
  });
  it('a box that slips was up in the air, and is back in the pile', () => {
    const t = make('slip');
    const top = over(t);
    t.s.drop();
    t.run(14);
    expect(t.log.map((x) => x.e)).toContain('near');
    expect(t.log.find((x) => x.e === 'slip')?.body?.key).toBe(top.key);
    expect(t.log.some((x) => x.e === 'out')).toBe(false);
    // It never goes down the chute without being won.
    expect(t.s.bodies.every((b) => b.m.position.x > CHUTE)).toBe(true);
    expect(t.s.bodies).toHaveLength(9);
    expect(t.s.phase).toBe('aim');
  });
  it('thirty goes in a row, whatever comes of them, end with the claw ready and nobody lost', () => {
    for (const how of ['hold', 'slip', 'air'] as const) {
      const t = make(how);
      for (let i = 0; i < 10; i++) {
        t.s.want = CHUTE + 30 + ((i * 53) % 200);
        t.run(2.5);
        t.s.drop();
        t.run(15);
        expect(t.s.phase, `${how} ${i}`).toBe('aim');
        for (const b of t.s.bodies) expect(b.m.position.x).toBeGreaterThan(CHUTE);
        while (t.s.bodies.length < 9) t.s.add(0);
      }
      t.run(3);
      expect(t.s.bodies).toHaveLength(9);
    }
  }, 60_000);
  it('no order is taken while the claw is at work', () => {
    const t = make('air');
    t.s.drop();
    t.run(0.3);
    expect(t.s.drop()).toBe(false);
  });
  it('moving makes it swing, and standing still calms it', () => {
    const t = make('air');
    t.s.dir = 1;
    t.run(0.3);
    expect(Math.abs(t.s.swing)).toBeGreaterThan(0.03);
    t.s.dir = 0;
    t.run(6);
    expect(Math.abs(t.s.swing)).toBeLessThan(0.02);
  });
  it('a slow phone and a fast one lose nobody', () => {
    const t = make('hold');
    for (let i = 0; i < 200; i++) t.s.step(0.2);
    expect(t.s.bodies.every((b) => b.m.position.y < H)).toBe(true);
    expect(t.s.bodies).toHaveLength(9);
  });
});
