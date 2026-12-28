/*
 * A few soft arcade sounds, made on the fly with Web Audio: no files to load. Quiet by
 * design, and off when the player turns sound off in settings.
 */

let ctx: AudioContext | null = null;
const on = () => {
  try {
    return (JSON.parse(localStorage.getItem('krazy.settings') ?? '{}') as { sound?: boolean }).sound !== false;
  } catch {
    return true;
  }
};

function tone(freq: number, ms: number, type: OscillatorType = 'sine', gain = 0.06, at = 0) {
  if (!on()) return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + ms / 1000);
  } catch {
    // No audio here: silence is fine.
  }
}

export const sfx = {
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
