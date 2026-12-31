import { secondTrick, trickOf, type KTrick } from '@krazy/economy';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../app/sound';
import { signatureOf } from './signatures';
import '../styles/act.css';

/*
 * A trick played out over the whole screen, wherever the companion was touched: at home, in the
 * hall and in a game. It is a show and nothing else: it takes no tap and changes nothing.
 */
interface Act {
  readonly at: number;
  readonly trick: KTrick;
  readonly bit: string;
  /** Where it stands, in the window. */
  readonly x: number;
  readonly y: number;
  /** What the one who scans points at. */
  readonly to: { readonly x: number; readonly y: number; readonly w: number; readonly h: number } | null;
}
let show: ((a: Act) => void) | null = null;
const LONG = 2_600;

/** The hint button of a game, or the one that plays at home: a place to look at, never an answer. */
function pointed(): Act['to'] {
  const el = [...document.querySelectorAll<HTMLElement>('[data-point]')].find((b) => b.offsetParent !== null && !(b as HTMLButtonElement).disabled);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}
const calm = () => document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export function playAct(series: string, i: number, from: { readonly x: number; readonly y: number }, form = 0): void {
  one(series, i, from, trickOf(series, i));
  // A legend of its garden signs it with a second one.
  if (form === 4) window.setTimeout(() => one(series, i, from, secondTrick(series, i)), LONG - 300);
}
function one(series: string, i: number, from: { readonly x: number; readonly y: number }, trick: KTrick): void {
  if (trick === 'lights') sfx.show();
  if (trick === 'dj') sfx.spin();
  if (!calm()) show?.({ at: Date.now(), trick, bit: signatureOf(`${series}:${i}`).bit, ...from, to: trick === 'look' ? pointed() : null });
}
export const middleOf = (el: Element | null): { x: number; y: number } => {
  const r = el?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
};

const MANY: Readonly<Record<KTrick, number>> = { hop: 8, doze: 6, sneeze: 22, dj: 12, look: 0, dance: 12, bubbles: 18, fire: 20, lights: 7, king: 26 };
export function ActStage() {
  const [act, setAct] = useState<Act | null>(null);
  useEffect(() => {
    show = setAct;
    return () => void (show = null);
  }, []);
  useEffect(() => {
    if (!act) return;
    const t = window.setTimeout(() => setAct(null), LONG);
    return () => window.clearTimeout(t);
  }, [act]);
  if (!act) return null;
  const to = act.to, angle = to ? Math.atan2(to.y + to.h / 2 - act.y, to.x + to.w / 2 - act.x) : 0, far = to ? Math.hypot(to.y + to.h / 2 - act.y, to.x + to.w / 2 - act.x) : 0;
  return createPortal(
    <div key={act.at} className={`act is-${act.trick}`} aria-hidden="true" style={{ '--x': `${act.x}px`, '--y': `${act.y}px`, '--turn': `${angle}rad`, '--far': `${far}px` } as React.CSSProperties}>
      {Array.from({ length: MANY[act.trick] }, (_, n) => (
        <i key={n} style={{ '--n': n, '--a': `${(n * 137.5) % 360}deg`, '--p': (n * 61) % 100 } as React.CSSProperties}>
          {act.trick === 'doze' ? 'z' : act.trick === 'lights' || act.trick === 'bubbles' || act.trick === 'king' || act.trick === 'dj' ? '' : act.bit}
        </i>
      ))}
      {act.trick === 'look' && <u />}
      {to && <em style={{ left: to.x - 6, top: to.y - 6, width: to.w + 12, height: to.h + 12 }} />}
      {(act.trick === 'lights' || act.trick === 'dj' || act.trick === 'king' || act.trick === 'bubbles' || act.trick === 'look') && [0, 1, 2, 3, 4, 5].map((n) => <s key={n} style={{ '--n': n, '--a': `${n * 60 + 20}deg` } as React.CSSProperties}>{act.bit}</s>)}
    </div>,
    document.body,
  );
}
/** What it throws about when you win together. */
export function Bits({ of, turn }: { of: string; turn: number }) {
  if (!turn) return null;
  return (
    <span className="bits" key={turn} aria-hidden="true">
      {Array.from({ length: 7 }, (_, n) => (
        <i key={n} style={{ '--a': `${n * 51 + 12}deg`, '--n': n } as React.CSSProperties}>
          {of}
        </i>
      ))}
    </span>
  );
}
