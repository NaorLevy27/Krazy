import * as THREE from 'three';
import { BOX_COLOR, CAPSULE_COLOR } from './colors';
import { HALF_X, HALF_Z, HOLE_X, HOLE_Z, LIP, RAIL_Y, BALL, SIDE, TALL, type Pit, type Thing } from './pit';

/*
 * The picture of the pit: real depth, drawn small and blown up without smoothing, so it belongs
 * with the rest of Krazy's pixels. The camera leans with the claw, moves in when it goes down,
 * and shakes when it lands.
 */

function pixels(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  (el.width = w), (el.height = h);
  const c = el.getContext('2d');
  if (c) draw(c);
  const t = new THREE.CanvasTexture(el);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const shade = (hex: string, k: number) => `#${new THREE.Color(hex).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#150d3a'), Math.abs(k)).getHexString()}`;

function boxSkin(color: string): THREE.Material[] {
  const side = pixels(24, 20, (c) => {
    (c.fillStyle = color), c.fillRect(0, 0, 24, 20);
    (c.fillStyle = shade(color, 0.35)), c.fillRect(0, 0, 24, 5), c.fillRect(0, 0, 1, 20);
    (c.fillStyle = shade(color, -0.35)), c.fillRect(0, 5, 24, 1), c.fillRect(23, 0, 1, 20), c.fillRect(0, 19, 24, 1);
    (c.fillStyle = '#ffd23f'), c.fillRect(3, 2, 2, 2), c.fillRect(19, 2, 2, 2);
    (c.fillStyle = '#ffffff'), c.fillRect(7, 7, 10, 11);
    c.fillStyle = '#d1268b';
    for (const [x, y, w, h] of [[10, 8, 4, 2], [13, 9, 2, 3], [11, 12, 3, 1], [11, 13, 2, 1], [11, 15, 2, 2], [9, 9, 2, 2]] as const) c.fillRect(x, y, w, h);
  });
  const lid = pixels(20, 20, (c) => {
    (c.fillStyle = shade(color, 0.25)), c.fillRect(0, 0, 20, 20);
    (c.fillStyle = shade(color, 0.55)), c.fillRect(0, 0, 20, 1), c.fillRect(0, 0, 1, 20);
    (c.fillStyle = shade(color, -0.3)), c.fillRect(0, 19, 20, 1), c.fillRect(19, 0, 1, 20);
    (c.fillStyle = '#ffffff'), c.fillRect(8, 1, 4, 18), c.fillRect(1, 8, 18, 4);
    (c.fillStyle = '#ffd23f'), c.fillRect(7, 7, 6, 6);
  });
  const m = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map });
  const s = m(side), l = m(lid);
  return [s, s, l, l, s, s];
}

export class PitView {
  private readonly gl: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  private readonly meshes = new Map<number, THREE.Object3D>();
  private readonly rail = new THREE.Group();
  private readonly trolley = new THREE.Group();
  private readonly cable: THREE.Mesh;
  private readonly claw = new THREE.Group();
  private readonly prongs: { readonly root: THREE.Group; readonly tip: THREE.Group }[] = [];
  private readonly mark: THREE.Mesh;
  private readonly plumb: THREE.Mesh;
  private readonly lamps: THREE.Mesh[] = [];
  private readonly bits: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  private readonly skins = new Map<string, THREE.Material[]>();
  private readonly bin: { dispose(): void }[] = [];
  private shake = 0;
  private near = 0;
  private follow = 0;
  private wide = 9;

  constructor(canvas: HTMLCanvasElement, private readonly color: string, private readonly night: boolean, private readonly still: boolean) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
    this.gl.setPixelRatio(1);
    this.scene.background = new THREE.Color(night ? '#06030f' : '#150b42');
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x4a34ab, night ? 0.55 : 2.1));
    const sun = new THREE.DirectionalLight(0xffffff, night ? 0.5 : 1.9);
    sun.position.set(-3, 9, 6);
    this.scene.add(sun);
    if (night) {
      const spot = new THREE.SpotLight(0xffe28a, 260, 14, 0.42, 0.6);
      spot.position.set(0.8, 7.5, 0.4);
      spot.target.position.set(0.8, 0, 0);
      this.scene.add(spot, spot.target);
    }
    this.room();

    // Two beams along the sides, one across that rides on them, and the trolley on it.
    const steel = this.flat(night ? '#d9a520' : '#aab6e8'), dark = this.flat('#3a2b86');
    for (const s of [-1, 1]) this.put(new THREE.BoxGeometry(0.12, 0.14, HALF_Z * 2), steel, s * (HALF_X - 0.06), RAIL_Y + 0.25, 0);
    this.rail.add(this.mesh(new THREE.BoxGeometry(HALF_X * 2, 0.13, 0.16), steel, 0, RAIL_Y + 0.25, 0));
    this.trolley.add(this.mesh(new THREE.BoxGeometry(0.62, 0.34, 0.5), this.flat(night ? '#ffc21a' : '#e8319f'), 0, RAIL_Y + 0.12, 0), this.mesh(new THREE.BoxGeometry(0.4, 0.1, 0.52), dark, 0, RAIL_Y - 0.08, 0));
    this.scene.add(this.rail, this.trolley);
    this.cable = this.mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5), steel, 0, 0, 0);
    this.scene.add(this.cable);
    const bright = this.flat(night ? '#ffd23f' : '#eef2ff'), mid = this.flat(night ? '#b87900' : '#8f9bd9');
    this.claw.add(this.mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.3, 8), bright, 0, 0.12, 0), this.mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8), mid, 0, -0.05, 0));
    for (let i = 0; i < 3; i++) {
      const hip = new THREE.Group(), root = new THREE.Group(), tip = new THREE.Group();
      hip.rotation.y = -((i * Math.PI * 2) / 3 + Math.PI / 6);
      root.position.set(0.18, -0.04, 0);
      root.add(this.mesh(new THREE.BoxGeometry(0.1, 0.46, 0.13), bright, 0, -0.2, 0));
      tip.position.set(0, -0.42, 0);
      tip.add(this.mesh(new THREE.BoxGeometry(0.09, 0.42, 0.12), mid, 0, -0.18, 0), this.mesh(new THREE.BoxGeometry(0.16, 0.07, 0.14), bright, -0.05, -0.38, 0));
      root.add(tip);
      hip.add(root);
      this.claw.add(hip);
      this.prongs.push({ root, tip });
    }
    this.scene.add(this.claw);
    // Where it would come down.
    // Seen through whatever stands before it: it is what one aims by.
    this.mark = new THREE.Mesh(this.keep(new THREE.RingGeometry(0.34, 0.54, 24)), this.keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false })));
    this.mark.renderOrder = 9;
    this.mark.rotation.x = -Math.PI / 2;
    const dot = new THREE.Mesh(this.keep(new THREE.CircleGeometry(0.62, 20)), this.keep(new THREE.MeshBasicMaterial({ color: 0x05020f, transparent: true, opacity: 0.45, depthWrite: false, depthTest: false })));
    dot.renderOrder = 8;
    dot.position.z = -0.005;
    this.mark.add(dot);
    this.scene.add(this.mark);
    // A plumb line from the claw down to it.
    this.plumb = this.mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 4), this.keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, depthTest: false })));
    this.plumb.renderOrder = 9;
    this.scene.add(this.plumb);
  }
  private keep<T extends { dispose(): void }>(x: T): T {
    this.bin.push(x);
    return x;
  }
  private flat(c: string | number): THREE.MeshLambertMaterial {
    return this.keep(new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
  }
  private mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0): THREE.Mesh {
    const o = new THREE.Mesh(this.keep(g), m);
    o.position.set(x, y, z);
    return o;
  }
  private put(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number): THREE.Mesh {
    const o = this.mesh(g, m, x, y, z);
    this.scene.add(o);
    return o;
  }

  private room(): void {
    const c = this.color, night = this.night;
    const wall = this.keep(pixels(64, 64, (k) => {
      (k.fillStyle = night ? '#0e0726' : shade(c, -0.72)), k.fillRect(0, 0, 64, 64);
      k.fillStyle = night ? '#1c1040' : shade(c, -0.5);
      for (let i = 0; i < 64; i += 8) k.fillRect(i, 0, 1, 64), k.fillRect(0, i, 64, 1);
      k.fillStyle = night ? '#ffd23f' : '#ffffff';
      for (const [x, y] of [[11, 9], [45, 14], [28, 27], [54, 37], [9, 44]] as const) (k.globalAlpha = 0.5), k.fillRect(x, y, 2, 2);
    }));
    const floor = this.keep(pixels(20, 14, (k) => {
      for (let x = 0; x < 20; x++) for (let y = 0; y < 14; y++) (k.fillStyle = (x + y) % 2 ? (night ? '#160c38' : '#3a2390') : night ? '#0f0829' : '#2d1b78'), k.fillRect(x, y, 1, 1);
    }));
    const w = this.keep(new THREE.MeshLambertMaterial({ map: wall })), f = this.keep(new THREE.MeshLambertMaterial({ map: floor }));
    const high = RAIL_Y + 0.7;
    const plane = (pw: number, ph: number, m: THREE.Material, x: number, y: number, z: number, rx: number, ry: number) => {
      const o = this.put(new THREE.PlaneGeometry(pw, ph), m, x, y, z);
      o.rotation.set(rx, ry, 0);
    };
    plane(HALF_X * 2, high, w, 0, high / 2, -HALF_Z, 0, 0);
    plane(HALF_Z * 2, high, w, -HALF_X, high / 2, 0, 0, Math.PI / 2);
    plane(HALF_Z * 2, high, w, HALF_X, high / 2, 0, 0, -Math.PI / 2);
    // The floor in two pieces, round the hole.
    const outX = HOLE_X + HALF_X, outZ = HALF_Z - HOLE_Z;
    plane(HALF_X - HOLE_X, HALF_Z * 2, f, (HALF_X + HOLE_X) / 2, 0, 0, -Math.PI / 2, 0);
    plane(outX, HALF_Z + HOLE_Z, f, -HALF_X + outX / 2, 0, (HOLE_Z - HALF_Z) / 2, -Math.PI / 2, 0);
    const pit = this.keep(new THREE.MeshBasicMaterial({ color: 0x05020f }));
    plane(outX, outZ, pit, -HALF_X + outX / 2, -1.1, HALF_Z - outZ / 2, -Math.PI / 2, 0);
    plane(outX, 1.1, pit, -HALF_X + outX / 2, -0.55, HOLE_Z, 0, 0);
    plane(outZ, 1.1, pit, HOLE_X, -0.55, HALF_Z - outZ / 2, 0, -Math.PI / 2);
    // Arrows down it.
    for (let i = 0; i < 2; i++) {
      const a = this.put(new THREE.ConeGeometry(0.2, 0.3, 4), this.keep(new THREE.MeshBasicMaterial({ color: c, transparent: true })), -HALF_X + outX / 2, 0.35 + i * 0.42, HALF_Z - outZ / 2);
      a.rotation.x = Math.PI;
      a.name = `arrow${i}`;
    }
    // Its lip, of glass with a bright edge.
    const glass = this.keep(new THREE.MeshLambertMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.28, depthWrite: false })), edge = this.flat('#e6f4ff');
    this.put(new THREE.BoxGeometry(0.08, LIP, outZ), glass, HOLE_X - 0.05, LIP / 2, HALF_Z - outZ / 2);
    this.put(new THREE.BoxGeometry(outX, LIP, 0.08), glass, -HALF_X + outX / 2, LIP / 2, HOLE_Z + 0.05);
    this.put(new THREE.BoxGeometry(0.11, 0.07, outZ), edge, HOLE_X - 0.05, LIP, HALF_Z - outZ / 2);
    this.put(new THREE.BoxGeometry(outX, 0.07, 0.11), edge, -HALF_X + outX / 2, LIP, HOLE_Z + 0.05);
    // The frame and its lamps.
    const frame = this.flat(night ? '#c98a00' : c);
    for (const s of [-1, 1]) this.put(new THREE.BoxGeometry(0.2, high, 0.2), frame, s * (HALF_X + 0.1), high / 2, HALF_Z + 0.1);
    this.put(new THREE.BoxGeometry(HALF_X * 2 + 0.4, 0.42, 0.24), frame, 0, high, HALF_Z + 0.1);
    this.put(new THREE.BoxGeometry(HALF_X * 2 + 0.4, 0.3, 0.24), frame, 0, -0.15, HALF_Z + 0.1);
    this.put(new THREE.BoxGeometry(HALF_X * 2 + 0.4, 1.6, 0.2), this.flat(shade(night ? '#c98a00' : c, -0.62)), 0, -1.1, HALF_Z + 0.08);
    for (let i = 0; i < 13; i++) this.lamps.push(this.put(new THREE.BoxGeometry(0.16, 0.16, 0.06), this.keep(new THREE.MeshBasicMaterial({ color: 0xffffff })), -HALF_X + (i * HALF_X * 2) / 12, high, HALF_Z + 0.25));
  }

  private shape(t: Thing): THREE.Object3D {
    if (t.kind === 'capsule') {
      const g = new THREE.Group(), c = CAPSULE_COLOR[t.rarity ?? 'common']!;
      const half = (from: number) => new THREE.SphereGeometry(BALL, 14, 7, 0, Math.PI * 2, from, Math.PI / 2);
      const base = this.mesh(half(Math.PI / 2), this.flat(c));
      const dome = this.mesh(half(0), this.keep(new THREE.MeshLambertMaterial({ color: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.62), transparent: true, opacity: 0.5, depthWrite: false })));
      const gift = this.mesh(new THREE.BoxGeometry(0.36, 0.3, 0.36), this.flat('#ffffff'), 0, 0.12, 0), bow = this.mesh(new THREE.BoxGeometry(0.38, 0.32, 0.1), this.flat('#e8319f'), 0, 0.12, 0);
      const band = this.mesh(new THREE.CylinderGeometry(BALL * 1.02, BALL * 1.02, 0.09, 14), this.flat(shade(c, -0.35)));
      g.add(base, gift, bow, band, dome);
      if (t.rarity === 'legendary') g.add(new THREE.PointLight(0xffc21a, 5, 2.4));
      return g;
    }
    const c = t.kind === 'gold' ? '#ffc21a' : BOX_COLOR;
    if (!this.skins.has(c)) {
      const s = boxSkin(c);
      s.forEach((m) => (this.keep(m), this.keep((m as THREE.MeshLambertMaterial).map!)));
      this.skins.set(c, s);
    }
    const g = new THREE.Group();
    g.add(this.mesh(new THREE.BoxGeometry(SIDE, TALL, SIDE), this.skins.get(c)!));
    // A lid a little wider than the box, so a heap reads as boxes and not as a wall.
    g.add(this.mesh(new THREE.BoxGeometry(SIDE + 0.07, 0.2, SIDE + 0.07), this.flat(shade(c, 0.22)), 0, TALL / 2 - 0.11, 0));
    return g;
  }

  /** Fits the picture to its place: small pixels, and the whole width of the machine in sight. */
  size(w: number, h: number): void {
    const px = w > 520 ? 3 : 2.1;
    this.gl.setSize(Math.max(80, Math.round(w / px)), Math.max(80, Math.round(h / px)), false);
    this.camera.aspect = w / h;
    const tan = Math.tan((this.camera.fov * Math.PI) / 360);
    // Wide enough for the frame, tall enough for the rail.
    this.wide = Math.max((HALF_X + 0.1) / (tan * this.camera.aspect), 3.5 / tan) + HALF_Z * 0.75;
    this.camera.updateProjectionMatrix();
  }
  knock(k: number): void {
    if (!this.still) this.shake = Math.max(this.shake, k);
  }
  burst(at: { x: number; y: number; z: number }, color: string, n: number, up = 3): void {
    for (let i = 0; i < n && this.bits.length < 90; i++) {
      const m = new THREE.Mesh(this.cube, new THREE.MeshBasicMaterial({ color }));
      m.position.set(at.x, at.y, at.z);
      this.scene.add(m);
      this.bits.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * up + 1, (Math.random() - 0.5) * 4), life: 0.5 + Math.random() * 0.6 });
    }
  }
  private readonly cube = new THREE.BoxGeometry(0.09, 0.09, 0.09);

  draw(p: Pit, dt: number, t: number): void {
    for (const x of p.things) {
      let o = this.meshes.get(x.key);
      if (!o) this.meshes.set(x.key, (o = this.shape(x))), this.scene.add(o);
      o.position.set(x.body.position.x, x.body.position.y, x.body.position.z);
      o.quaternion.set(x.body.quaternion.x, x.body.quaternion.y, x.body.quaternion.z, x.body.quaternion.w);
    }
    for (const [k, o] of this.meshes) if (!p.things.some((x) => x.key === k)) this.scene.remove(o), this.meshes.delete(k);

    const h = p.hub();
    this.rail.position.z = p.z;
    this.trolley.position.set(p.x, 0, p.z);
    const a = new THREE.Vector3(p.x, RAIL_Y, p.z), b = new THREE.Vector3(h.x, h.y + 0.25, h.z);
    this.cable.position.copy(a).add(b).multiplyScalar(0.5);
    this.cable.scale.y = a.distanceTo(b);
    this.cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize());
    this.claw.position.set(h.x, h.y, h.z);
    this.claw.rotation.set(-p.leanZ, 0, p.leanX);
    for (const g of this.prongs) (g.root.rotation.z = 0.12 + p.open * 0.62), (g.tip.rotation.z = -0.42 - (1 - p.open) * 0.2);

    const under = p.below(), show = p.phase === 'aim' || p.phase === 'drop';
    this.mark.visible = show;
    this.mark.position.set(h.x, under.top + 0.03, h.z);
    (this.mark.material as THREE.MeshBasicMaterial).color.set(under.thing ? (under.off < 0.45 ? '#5dff9e' : '#ffe14a') : '#ffffff');
    const drop = h.y - 0.7 - under.top;
    this.plumb.visible = show && drop > 0.1;
    this.plumb.position.set(h.x, under.top + drop / 2, h.z);
    this.plumb.scale.y = Math.max(0.01, drop);
    (this.plumb.material as THREE.MeshBasicMaterial).color.copy((this.mark.material as THREE.MeshBasicMaterial).color);
    const pulse = 1 + Math.sin(t * 6) * 0.05;
    this.mark.scale.set(pulse, pulse, 1);

    this.lamps.forEach((l, i) => (l.material as THREE.MeshBasicMaterial).color.set((Math.floor(t * (p.slide > 0.05 ? 14 : 5)) + i) % 4 === 0 ? '#fff3a6' : this.night ? '#5a3c00' : '#4a1f86'));
    for (let i = 0; i < 2; i++) {
      const o = this.scene.getObjectByName(`arrow${i}`) as THREE.Mesh | undefined;
      if (o) (o.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.55 * Math.max(0, Math.sin(t * 5 + i * 1.6));
    }
    for (const x of this.bits) {
      x.v.y -= 9 * dt;
      x.m.position.addScaledVector(x.v, dt);
      if ((x.life -= dt) <= 0) this.scene.remove(x.m), (x.m.material as THREE.Material).dispose();
    }
    for (let i = this.bits.length - 1; i >= 0; i--) if (this.bits[i]!.life <= 0) this.bits.splice(i, 1);

    // The camera: leans after the claw, comes nearer when it matters.
    const busy = p.phase === 'drop' || p.phase === 'close' || (p.phase === 'lift' && p.held !== null);
    const ease = Math.min(1, dt * 2.6);
    this.near += ((busy && !this.still ? 1 : 0) - this.near) * ease;
    this.follow += ((this.still ? 0 : p.x) - this.follow) * ease;
    this.shake *= 1 - Math.min(1, dt * 8);
    const d = this.wide * (1 - this.near * 0.13), j = () => (Math.random() - 0.5) * this.shake;
    this.camera.position.set(this.follow * 0.32 + j(), 3 + d * 0.42 + j(), d * 0.93);
    this.camera.lookAt(this.follow * 0.12, 2.75 - this.near * 0.45, 0);
    this.gl.render(this.scene, this.camera);
  }
  dispose(): void {
    this.bin.forEach((x) => x.dispose());
    this.bits.forEach((x) => (x.m.material as THREE.Material).dispose());
    this.cube.dispose();
    this.gl.dispose();
  }
}
