/*
 * The tune in the background, played by the phone itself: no file to load, and never quite the
 * same twice. A soft chord, a slow bass and a few notes over it, quieter still beside a puzzle.
 * It starts with the first touch (phones allow no sound before that) and stops with the app.
 */
export type Mood = 'home' | 'play' | 'arcade';

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Chords of four notes, the bass first. Two rounds, so the ear doesn't count them. */
const CHORDS = [
  [45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62],
  [45, 57, 60, 64], [38, 57, 62, 65], [41, 57, 60, 65], [43, 55, 59, 62],
] as const;
const SCALE = [69, 72, 74, 76, 79, 81, 84] as const;
const MOODS: Readonly<Record<Mood, { readonly beat: number; readonly notes: number; readonly pluck: number; readonly gain: number }>> = {
  home: { beat: 0.36, notes: 0.42, pluck: 0.5, gain: 0.5 },
  arcade: { beat: 0.27, notes: 0.55, pluck: 0.85, gain: 0.5 },
  // Room to think: hardly more than the chords.
  play: { beat: 0.46, notes: 0.16, pluck: 0.2, gain: 0.3 },
};
const STEPS = 8, AHEAD = 0.6;

let ctx: AudioContext | null = null, out: GainNode | null = null;
let timer = 0, step = 0, next = 0, last = 3, mood: Mood = 'home', wanted = false, touched = false;

function note(freq: number, at: number, long: number, type: OscillatorType, gain: number, soft = 0.02) {
  const o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(gain, at + soft);
  g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  o.connect(g).connect(out!);
  o.start(at);
  o.stop(at + long + 0.05);
}
function write() {
  if (!ctx || !out) return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.1;
  while (next < ctx.currentTime + AHEAD) {
    const m = MOODS[mood], chord = CHORDS[Math.floor(step / STEPS) % CHORDS.length]!, k = step % STEPS;
    if (k === 0) {
      note(midi(chord[0]), next, m.beat * 7, 'triangle', 0.13, 0.05);
      for (const n of chord.slice(1)) note(midi(n), next, m.beat * STEPS * 1.1, 'sine', 0.045, 0.5);
    }
    if (k === 4) note(midi(chord[0] + 12), next, m.beat * 3, 'triangle', 0.06, 0.03);
    if (Math.random() < m.pluck) note(midi(chord[1 + (k % 3)]! + 12), next, m.beat * 1.6, 'triangle', 0.03);
    if (k % 2 === 0 && Math.random() < m.notes) {
      // A melody walks: it seldom jumps.
      last = Math.max(0, Math.min(SCALE.length - 1, last + Math.floor(Math.random() * 5) - 2));
      note(midi(SCALE[last]!), next, m.beat * 3.2, 'square', 0.014, 0.015);
    }
    next += m.beat;
    step++;
  }
}
const play = () => wanted && touched && document.visibilityState === 'visible';
function settle(): void {
  try {
    if (!play()) {
      window.clearInterval(timer);
      timer = 0;
      if (ctx && out) out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15);
      const was = ctx;
      window.setTimeout(() => !play() && void was?.suspend().catch(() => undefined), 600);
      return;
    }
    if (!ctx) {
      // Beside whatever else the phone plays, and silent with its mute switch.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'ambient';
      ctx = new AudioContext();
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 2_200;
      out = ctx.createGain();
      out.gain.value = 0.0001;
      out.connect(low).connect(ctx.destination);
    }
    void ctx.resume().catch(() => undefined);
    out!.gain.setTargetAtTime(MOODS[mood].gain, ctx.currentTime, 0.8);
    if (!timer) timer = window.setInterval(write, 200);
  } catch {
    // No audio here: silence is fine.
  }
}
export function setMusic(on: boolean, where: Mood): void {
  if (on === wanted && where === mood) return;
  wanted = on;
  mood = where;
  settle();
}
/** Listens for the first touch, and for the app going away and coming back. */
export function readyMusic(): () => void {
  const touch = () => {
    touched = true;
    settle();
  };
  // Every touch, not only the first: a call or another app may have stopped it.
  window.addEventListener('pointerup', touch);
  document.addEventListener('visibilitychange', settle);
  return () => {
    window.removeEventListener('pointerup', touch);
    document.removeEventListener('visibilitychange', settle);
    wanted = false;
    settle();
  };
}
