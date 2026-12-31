/*
 * A few soft arcade sounds, made on the fly with Web Audio: no files to load. Quiet by
 * design, and off when the player turns sound off in settings.
 */

let ctx: AudioContext | null = null;
/** The sound pack in use, from the arcade's counter. */
let pack = '';
/** How loud, by the settings. */
let loud = 1;
const on = () => {
  try {
    const s = JSON.parse(localStorage.getItem('krazy.settings') ?? '{}') as { sound?: boolean; sounds?: string; soundLevel?: number; muted?: boolean };
    pack = s.sounds ?? '';
    loud = [0, 0.45, 1, 1.7][s.soundLevel ?? 2] ?? 1;
    return s.sound !== false && !s.muted;
  } catch {
    return true;
  }
};

function tone(freq: number, ms: number, type: OscillatorType = 'sine', gain = 0.06, at = 0) {
  if (!on()) return;
  if (pack === 'chip') return note(freq, ms, 'square', gain * 0.5, at);
  if (pack === 'xylo') return note(freq * 2, Math.min(260, ms + 80), 'sine', gain, at), note(freq * 8, 60, 'sine', gain * 0.35, at);
  if (pack === 'drip') return slide(freq * 0.8, freq * 1.9, Math.min(140, ms + 20), 'sine', gain * 1.2, at);
  if (pack === 'space') return [0, 0.17, 0.34].forEach((d, i) => note(freq * (1 - i * 0.004), ms + 60, 'triangle', gain / (1 + i * 1.6), at + d));
  note(freq, ms, type, gain, at);
}
function note(freq: number, ms: number, type: OscillatorType, gain: number, at: number) {
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain * loud, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + ms / 1000);
  } catch {
    // No audio here: silence is fine.
  }
}

/** A tone that slides from one pitch to another. */
function slide(from: number, to: number, ms: number, type: OscillatorType, gain: number, at = 0) {
  if (!on()) return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + ms / 1000);
    g.gain.setValueAtTime(gain * loud, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + ms / 1000);
  } catch {
    // Silence is fine.
  }
}
/** A short burst of noise: a thud, a click, a shake. */
function noise(ms: number, freq: number, gain: number, at = 0) {
  if (!on()) return;
  try {
    ctx ??= new AudioContext();
    const n = Math.floor((ctx.sampleRate * ms) / 1000), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf;
    f.type = 'lowpass';
    f.frequency.value = freq;
    g.gain.value = gain * loud;
    s.connect(f).connect(g).connect(ctx.destination);
    s.start(ctx.currentTime + at);
  } catch {
    // Silence is fine.
  }
}

/** The motor of the claw: hums while it moves, higher when it lifts. */
let hum: { o: OscillatorType; osc: OscillatorNode; gain: GainNode } | null = null;
export function motor(freq: number | null): void {
  try {
    if (freq === null || !on()) {
      if (!hum || !ctx) return;
      hum.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
      hum.osc.stop(ctx.currentTime + 0.3);
      hum = null;
      return;
    }
    ctx ??= new AudioContext();
    if (!hum) {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), f = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      f.type = 'lowpass';
      f.frequency.value = 480;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.setTargetAtTime(0.028 * loud, ctx.currentTime, 0.06);
      osc.frequency.value = freq;
      osc.connect(f).connect(gain).connect(ctx.destination);
      osc.start();
      hum = { o: 'sawtooth', osc, gain };
    }
    hum.osc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.08);
  } catch {
    // Silence is fine.
  }
}

const FANFARE: Readonly<Record<string, readonly number[]>> = {
  common: [659, 784],
  rare: [587, 740, 880],
  epic: [523, 659, 784, 1047],
  wonderful: [523, 659, 784, 1047, 1319, 1568],
  legendary: [392, 523, 659, 784, 1047, 1319, 1568, 2093],
};

export const sfx = {
  /** A Krazyk's own little voice, from its name: two or three notes that are always the same. */
  voice: (key: string, up = true, form = 0) => {
    const n = [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7), base = 380 + (n % 9) * 55;
    // Once it has its ring of light, it sings in two voices.
    if (form >= 3) [1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m * 1.5, 170, 'sine', 0.028, 0.05 + i * 0.09));
    [1, 1 + ((n % 4) + 1) / 8, up ? 1.5 : 0.75].slice(0, 2 + (n % 2)).forEach((m, i) => tone(base * m, 90, n % 3 ? 'triangle' : 'square', 0.035, i * 0.09));
  },
  /** The claw machine, step by step. */
  coinIn: () => (tone(1319, 60, 'square', 0.03), tone(1760, 160, 'square', 0.03, 0.06), noise(50, 5000, 0.05, 0.12)),
  bump: () => (noise(130, 420, 0.22), tone(92, 130, 'sine', 0.12)),
  clamp: () => (noise(45, 3800, 0.12), tone(330, 60, 'square', 0.03), tone(247, 90, 'square', 0.03, 0.05)),
  near: () => [0, 0.09, 0.18, 0.27, 0.36].forEach((t, i) => tone(520 + i * 70, 70, 'triangle', 0.045, t)),
  slip: () => (slide(900, 130, 520, 'triangle', 0.08), noise(160, 380, 0.2, 0.5)),
  /** A light show, and a record being spun: a few bars of their own. */
  show: () => [523, 659, 784, 1047, 880, 1047, 1319, 1568].forEach((f, i) => (tone(f, 170, 'square', 0.026, i * 0.16), i % 2 === 0 && tone(f / 4, 220, 'triangle', 0.08, i * 0.16))),
  spin: () => (slide(300, 1500, 130, 'sawtooth', 0.03), slide(1400, 260, 170, 'sawtooth', 0.03, 0.14), [0, 1, 2, 3, 4, 5].forEach((i) => (tone(i % 2 ? 110 : 82, 150, 'triangle', 0.1, 0.36 + i * 0.22), noise(45, 6000, 0.05, 0.47 + i * 0.22)))),
  /** The lid of a box. */
  pop: () => (slide(180, 720, 110, 'square', 0.06), noise(110, 2600, 0.14)),
  thud: () => noise(60, 260, 0.09),
  tick: () => tone(1180, 22, 'square', 0.018),
  fall: () => slide(500, 1200, 260, 'triangle', 0.05),
  /** Before a doll or a piece is shown: longer and higher the rarer it is. */
  riser: (ms: number) => (slide(140, 1100, ms, 'sawtooth', 0.025), slide(280, 2200, ms, 'triangle', 0.03)),
  reveal: (rarity: string) => {
    const notes = FANFARE[rarity] ?? FANFARE.common!;
    notes.forEach((f, i) => (tone(f, 220, 'triangle', 0.07, i * 0.085), tone(f / 2, 200, 'square', 0.018, i * 0.085)));
    if (rarity === 'wonderful' || rarity === 'legendary') [1047, 1319, 1568].forEach((f) => tone(f, 900, 'triangle', 0.045, notes.length * 0.085));
    if (rarity === 'legendary') (noise(500, 900, 0.16), tone(65, 700, 'sine', 0.16));
  },
  melt: () => [1568, 1319, 1175, 988, 880].forEach((f, i) => tone(f, 90, 'sine', 0.035, i * 0.06)),
  lights: () => (slide(420, 60, 700, 'sawtooth', 0.05), tone(55, 900, 'sine', 0.14, 0.5)),
  /** Each pad of Sequence has its own note. */
  pad: (i: number) => tone([262, 330, 392, 523, 587, 659, 784, 880, 988][i % 9]!, 240, 'triangle', 0.07),
  tap: () => tone(660, 70, 'triangle'),
  hit: () => tone(880, 90, 'square', 0.035),
  miss: () => tone(200, 140, 'sine', 0.05),
  coin: () => {
    tone(988, 80, 'square', 0.03);
    tone(1319, 160, 'square', 0.03, 0.08);
  },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 160, 'triangle', 0.05, i * 0.1)),
  over: () => [392, 330, 262].forEach((f, i) => tone(f, 180, 'sine', 0.05, i * 0.13)),
};
