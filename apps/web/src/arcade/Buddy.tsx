import { bondOf, doesAsMuchAs, hasKrazyk, krazykAt, rarityOf, readKrazyk } from '@krazy/economy';
import type { KrazykFace } from '@krazy/ui';
import { useEffect, useRef, useState, useMemo } from 'react';
import { useAvatar } from '../app/avatar';
import { useSettings } from '../app/settings';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { LINES, type Moment } from './buddyLines';
import { Performer } from './Performer';

/** The Krazyk chosen to come along, if it is still on the shelf. */
/** Whoever comes along, looking as it does on the shelf. */
export function useBuddy() {
  const { buddy } = useAvatar();
  const { shelf } = useWallet();
  const k = readKrazyk(buddy);
  const shines = shelf.shining.has(buddy ?? '');
  return useMemo(() => (k && hasKrazyk(shelf, k.series, k.i) ? { ...k, how: shines ? ('shine' as const) : ('' as const) } : null), [k?.series, k?.i, shelf, shines]);
}
const FACE: Readonly<Record<Moment, KrazykFace>> = { hi: 'happy', good: 'happy', miss: 'sad', hint: 'wow', win: 'happy', lose: 'sad', tap: 'wow', wait: 'blink' };

interface Props {
  readonly mistakes: number;
  readonly progress: number;
  readonly hinted: boolean;
  /** Null while the game goes on. */
  readonly won: boolean | null;
}
/** It sits by the game's name, blinks, and says a word now and then. It never knows the answer. */
export function Buddy({ mistakes, progress, hinted, won }: Props) {
  const k = useBuddy();
  const { trick, pal } = useSettings();
  const quietPal = pal !== 'full';
  const { perks, purchases } = useWallet();
  const [now, setNow] = useState<{ m: Moment; line: string; at: number } | null>(null);
  const [blink, setBlink] = useState(false);
  const spoke = useRef(0);
  const say = (m: Moment, always = false) => {
    // Quiet most of the time: a word every half a minute, unless something big happened.
    const t = Date.now(), line = !k ? '' : LINES[krazykAt(k.series, k.i).mood][m][Math.floor(Math.random() * LINES[krazykAt(k.series, k.i).mood][m].length)]!;
    const quiet = !always && t - spoke.current < (m === 'miss' ? 7_000 : 15_000);
    if (!quiet) spoke.current = t;
    // A rare one also has a voice of its own.
    if (k && !quietPal && doesAsMuchAs(k.i, 'rare') && (m === 'win' || m === 'lose' || m === 'tap')) sfx.voice(`${k.series}:${k.i}`, m !== 'lose');
    setNow({ m, line: quiet || quietPal ? '' : line, at: t });
  };
  const id = k ? `${k.series}:${k.i}` : '';
  useEffect(() => {
    if (id) say('hi', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const was = useRef({ mistakes, progress, hinted, won });
  useEffect(() => {
    const p = was.current;
    was.current = { mistakes, progress, hinted, won };
    if (!id) return;
    if (won !== null && p.won === null) say(won ? 'win' : 'lose', true);
    else if (won !== null) return;
    else if (mistakes > p.mistakes) say('miss');
    else if (hinted && !p.hinted) say('hint');
    else if ([0.5, 0.8].some((x) => p.progress < x && progress >= x)) say('good');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mistakes, progress, hinted, won, id]);
  // Nothing happened for a while: once in a long wait it says so, and never twice in a row.
  const over = won !== null, asked = useRef(0);
  useEffect(() => {
    if (!id || over) return;
    const t = window.setTimeout(() => asked.current++ < 2 && document.visibilityState === 'visible' && say('wait', true), 25_000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, over, progress, mistakes, hinted]);
  // A rare one looks where the finger goes.
  const body = useRef<HTMLButtonElement>(null);
  const [gaze, setGaze] = useState<'' | 'left' | 'right'>('');
  const follows = k !== null && pal !== 'off' && doesAsMuchAs(k.i, 'rare');
  useEffect(() => {
    if (!follows) return;
    let back = 0;
    const look = (e: PointerEvent) => {
      const r = body.current?.getBoundingClientRect();
      if (!r) return;
      const x = e.clientX - (r.left + r.width / 2);
      setGaze(Math.abs(x) < 24 ? '' : x < 0 ? 'left' : 'right');
      window.clearTimeout(back);
      back = window.setTimeout(() => setGaze(''), 1600);
    };
    window.addEventListener('pointerdown', look, { passive: true });
    window.addEventListener('pointermove', look, { passive: true });
    return () => {
      window.clearTimeout(back);
      window.removeEventListener('pointerdown', look);
      window.removeEventListener('pointermove', look);
    };
  }, [follows]);
  useEffect(() => {
    if (!now) return;
    const t = window.setTimeout(() => setNow(null), now.m === 'win' ? 4200 : 2600);
    return () => window.clearTimeout(t);
  }, [now]);
  useEffect(() => {
    if (!id) return;
    const t = window.setInterval(() => (setBlink(true), window.setTimeout(() => setBlink(false), 140)), 3400);
    return () => window.clearInterval(t);
  }, [id]);
  if (!k || pal === 'off') return null;
  const show = trick && perks.has(trick) ? trick : '';
  const act = now?.m === 'tap' ? (show === 'flip' ? 'is-flip' : 'is-hop') : now?.m === 'win' ? (show === 'dance' || (!show && doesAsMuchAs(k.i, 'rare')) ? 'is-dance' : 'is-hop') : now?.m === 'miss' || now?.m === 'lose' ? 'is-shake' : now?.m === 'wait' ? 'is-yawn' : now ? 'is-hop' : '';
  // The closer it is, the bigger it stands, and it wears what it got.
  const bond = bondOf(purchases, id);
  return (
    <span className={`buddy is-${rarityOf(k.i)} ${quietPal ? 'is-small' : ''} ${doesAsMuchAs(k.i, 'legendary') ? 'is-legend' : ''}`}>
      <button ref={body} className={`buddy__body ${act}`} key={now?.at ?? 0} onClick={() => say('tap', true)} aria-label={`${krazykAt(k.series, k.i).name}, המלווה שלך`}>
        <Performer machine={k.series} i={k.i} how={k.how} face={now ? FACE[now.m] : blink ? 'blink' : gaze} size={quietPal ? 30 : 42 + bond.rank} turn={now && (now.m === 'win' || now.m === 'tap') ? now.at : 0} />
        {bond.now && <em className="bond-mark">{bond.now.icon}</em>}
      </button>
      {show === 'bubbles' && (now?.m === 'win' || now?.m === 'tap') && [0, 1, 2, 3, 4].map((i) => <i key={i} className="buddy__bubble" style={{ '--i': i } as React.CSSProperties} />)}
      {now?.line && (
        <span className="buddy__say" role="status" key={`s${now.at}`}>
          {now.line}
        </span>
      )}
    </span>
  );
}
