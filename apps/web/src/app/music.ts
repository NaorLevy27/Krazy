/*
 * The band in the background: plays a song from songs.ts note by note, a little softer beside a
 * puzzle. It starts with the first touch (phones allow no sound before that) and stops with the app.
 */
import { keyOf, stepOf, type Song } from './songs';

export type Mood = 'home' | 'play' | 'arcade';
const LOUD: Readonly<Record<Mood, number>> = { home: 0.55, arcade: 0.6, play: 0.32 };
const LEVEL = [0, 0.45, 1, 1.8] as const, AHEAD = 0.6;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

let ctx: AudioContext | null = null, out: GainNode | null = null, hiss: AudioBuffer | null = null;
let timer = 0, step = 0, next = 0, song: Song | null = null, mood: Mood = 'home', level = 2, touched = false;

function note(key: number, at: number, long: number, type: OscillatorType, gain: number, soft = 0.012) {
  const o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = type;
  o.frequency.value = hz(key);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(gain, at + soft);
  g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  o.connect(g).connect(out!);
  o.start(at);
  o.stop(at + long + 0.05);
}
function kick(at: number, gain: number) {
  const o = ctx!.createOscillator(), g = ctx!.createGain();
  o.frequency.setValueAtTime(130, at);
  o.frequency.exponentialRampToValueAtTime(42, at + 0.12);
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
  o.connect(g).connect(out!);
  o.start(at);
  o.stop(at + 0.2);
}
function brush(at: number, gain: number, long = 0.05) {
  if (!hiss) {
    hiss = ctx!.createBuffer(1, Math.floor(ctx!.sampleRate * 0.2), ctx!.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx!.createBufferSource(), g = ctx!.createGain(), f = ctx!.createBiquadFilter();
  s.buffer = hiss;
  f.type = 'highpass';
  f.frequency.value = 5_000;
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  s.connect(f).connect(g).connect(out!);
  s.start(at);
  s.stop(at + long);
}
/** One step of the song, all the instruments. The second time round the tune rests for half of it. */
function sound(s: Song, n: number, at: number, beat: number) {
  const bar = Math.floor(n / 8) % 8, k = n % 8, round = Math.floor(n / 64) % 3, root = s.chords[bar]!, down = 12 * Math.ceil((s.root - 47) / 12);
  const chord = [0, 2, 4].map((i) => keyOf(s, root + i));
  if (k === 0) {
    note(chord[0]! - down - (chord[0]! - down > 50 ? 12 : 0), at, beat * 3.4, 'triangle', 0.16, 0.02);
    for (const c of chord) note(c, at, beat * 8.4, 'sine', 0.032, 0.25);
  }
  if (k === 4 || (k === 6 && s.drums === 'beat')) note(chord[0]! - down - (chord[0]! - down > 50 ? 12 : 0), at, beat * 1.7, 'triangle', 0.11, 0.02);
  if (s.run === 2 || (s.run === 1 && k % 2 === 1)) note(chord[[0, 1, 2, 1][k % 4]!]! + 12, at, beat * 1.1, 'triangle', 0.022);
  const tune = stepOf(s.tune[bar * 8 + k]);
  if (tune !== null && !(round === 2 && bar < 4)) {
    // Held until the next one.
    let hold = 1;
    while (hold < 6 && k + hold < 8 && s.tune[bar * 8 + k + hold] === '.') hold++;
    note(keyOf(s, tune) + (round === 1 && bar >= 4 ? 12 : 0), at, beat * (hold + 0.4), s.lead, s.lead === 'square' ? 0.026 : 0.062);
  }
  if (s.drums === 'soft' && k % 4 === 2) brush(at, 0.022);
  if (s.drums === 'beat') (k % 4 === 0 && kick(at, 0.2), k % 4 === 2 && brush(at, 0.06, 0.1), k % 2 === 1 && brush(at, 0.02));
  if (s.drums === 'march') (k % 4 === 0 && kick(at, 0.16), (k % 4 === 2 || k === 7) && brush(at, 0.05, 0.08));
}
function write() {
  if (!ctx || !out || !song) return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.1;
  const beat = 60 / song.speed;
  while (next < ctx.currentTime + AHEAD) {
    sound(song, step++, next, beat);
    next += beat;
  }
}
const play = () => song !== null && level > 0 && touched && document.visibilityState === 'visible';
function settle(): void {
  try {
    if (!play()) {
      window.clearInterval(timer);
      timer = 0;
      if (ctx && out) out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1);
      const was = ctx;
      window.setTimeout(() => !play() && void was?.suspend().catch(() => undefined), 500);
      return;
    }
    if (!ctx) {
      // Beside whatever else the phone plays, and silent with its mute switch.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'ambient';
      ctx = new AudioContext();
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 6_500;
      out = ctx.createGain();
      out.gain.value = 0.0001;
      out.connect(low).connect(ctx.destination);
    }
    void ctx.resume().catch(() => undefined);
    out!.gain.setTargetAtTime(LOUD[mood] * LEVEL[level as 1 | 2 | 3], ctx.currentTime, 0.4);
    if (!timer) timer = window.setInterval(write, 200);
  } catch {
    // No audio here: silence is fine.
  }
}
let inRoom: string | null = null;
const rooms = new Set<() => void>();
/** The song of the arcade one is in, over the one that was picked. */
export function setRoomSong(id: string | null): void {
  if (id === inRoom) return;
  inRoom = id;
  rooms.forEach((f) => f());
}
export const onRoomSong = (f: () => void) => (rooms.add(f), () => void rooms.delete(f));
export const roomSong = () => inRoom;
/** What to play and how loud; null or 0 for silence. */
export function setMusic(s: Song | null, loud: number, where: Mood): void {
  if (s !== song) (step = 0), (next = 0);
  song = s;
  level = loud;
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
    song = null;
    settle();
  };
}
