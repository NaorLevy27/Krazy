import { bondOf, doesAsMuchAs, hasKrazyk, krazykAt, RARITY_LABEL, rarityOf, readKrazyk } from '@krazy/economy';
import type { KrazykFace } from '@krazy/ui';
import { useEffect, useRef, useState, useMemo } from 'react';
import { useForms } from '../app/forms';
import { useAvatar } from '../app/avatar';
import { useSettings } from '../app/settings';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { Bits, middleOf, playAct } from './act';
import { lineOf, type Moment } from './buddyLines';
import { Performer } from './Performer';
import { signatureOf } from './signatures';

/** The Krazyk chosen to come along, if it is still on the shelf. */
/** Whoever comes along, looking as it does on the shelf. */
export function useBuddy() {
  const { buddy } = useAvatar();
  const { shelf } = useWallet();
  const k = readKrazyk(buddy);
  const shines = shelf.shining.has(buddy ?? ''), form = useForms()(buddy ?? '');
  return useMemo(() => (k && hasKrazyk(shelf, k.series, k.i) ? { ...k, how: shines ? ('shine' as const) : ('' as const), form } : null), [k?.series, k?.i, shelf, shines, form]);
}
const FACE: Readonly<Record<Moment, KrazykFace>> = { hi: 'happy', good: 'happy', miss: 'sad', hint: 'wow', win: 'happy', lose: 'sad', tap: 'wow', wait: 'blink', sleep: 'blink', wake: 'wow' };
/** What it does with its body at each moment: always the same, so it can be read without the words. */
const ACT: Readonly<Record<Moment, string>> = { hi: 'is-hop', good: 'is-hop', miss: 'is-shake', hint: 'is-hop', win: 'is-hop', lose: 'is-shake', tap: 'is-hop', wait: 'is-yawn', sleep: '', wake: 'is-hop' };
/** How long nothing happens before it yawns, and before it falls asleep. */
const YAWN = 25_000, DOZE = 60_000;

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
  /** Something was said since the last move; waking up has nothing to add to it. */
  const said = useRef(false);
  const spoke = useRef(0), [touched, setTouched] = useState(0);
  const say = (m: Moment, always = false) => {
    // It shows what it feels, and speaks only at the end of a game or when it is touched.
    const t = Date.now(), own = k ? signatureOf(`${k.series}:${k.i}`) : null, line = !k ? '' : m === 'hi' ? own!.hi : m === 'win' ? own!.won : m === 'tap' && Math.random() < 0.6 ? own!.tap : lineOf(krazykAt(k.series, k.i).mood, m);
    const quiet = !always && t - spoke.current < (m === 'miss' ? 7_000 : 15_000);
    if (!quiet) spoke.current = t;
    // Each has a voice of its own.
    if (k && !quietPal && (m === 'win' || m === 'lose' || m === 'tap')) sfx.voice(`${k.series}:${k.i}`, m !== 'lose', k.form);
    said.current = m !== 'wait' && m !== 'sleep';
    setNow({ m, line: quiet || quietPal || (m !== 'win' && m !== 'lose' && m !== 'tap') ? '' : line, at: t });
  };
  /** A hop without a word. */
  const cheered = useRef(0), cheer = () => {
    cheered.current = Date.now();
    said.current = true;
    setNow((n) => (n?.line ? n : { m: 'good', line: '', at: Date.now() }));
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
    // Every right step shows on it, the same way each time; the words stay for the big ones.
    else if (progress > p.progress && Date.now() - cheered.current > 1_500) cheer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mistakes, progress, hinted, won, id]);
  // Nothing happened for a while: it yawns and says so, then falls asleep until the next move.
  const over = won !== null, [asleep, setAsleep] = useState(false), slept = useRef(false);
  slept.current = asleep;
  useEffect(() => {
    if (slept.current) {
      setAsleep(false);
      if (!over && !said.current) say('wake', true);
    }
    said.current = false;
    if (!id || over) return;
    const seen = () => document.visibilityState === 'visible';
    const yawn = window.setTimeout(() => seen() && say('wait', true), YAWN), doze = window.setTimeout(() => seen() && (say('sleep', true), setAsleep(true)), DOZE);
    return () => {
      window.clearTimeout(yawn);
      window.clearTimeout(doze);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, over, progress, mistakes, hinted, touched]);
  // Touching the board is not waiting, also in games that count progress only by whole words.
  useEffect(() => {
    if (!id || over) return;
    let last = Date.now();
    const move = () => {
      if (!slept.current && Date.now() - last < 3_000) return;
      last = Date.now();
      setTouched((n) => n + 1);
    };
    window.addEventListener('pointerdown', move, { passive: true });
    window.addEventListener('keydown', move);
    return () => {
      window.removeEventListener('pointerdown', move);
      window.removeEventListener('keydown', move);
    };
  }, [id, over]);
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
  const act = !now ? '' : now.m === 'tap' && show === 'flip' ? 'is-flip' : now.m === 'win' ? (show === 'dance' ? 'is-dance' : `won-${signatureOf(id).win}`) : ACT[now.m];
  // The closer it is, the bigger it stands, and it wears what it got.
  const bond = bondOf(purchases, id);
  return (
    <span className={`buddy is-${rarityOf(k.i)} ${quietPal ? 'is-small' : ''} ${doesAsMuchAs(k.i, 'legendary') ? 'is-legend' : ''}`}>
      <button ref={body} className={`buddy__body ${act}`} key={now?.at ?? 0} onClick={() => (say('tap', true), !quietPal && playAct(k.series, k.i, middleOf(body.current), k.form))} aria-label={`${krazykAt(k.series, k.i).name}, ${RARITY_LABEL[rarityOf(k.i)]}, המלווה שלך`}>
        <Performer machine={k.series} i={k.i} how={k.how} form={k.form} face={asleep ? 'blink' : now ? FACE[now.m] : blink ? 'blink' : gaze} size={quietPal ? 30 : 42 + bond.rank} turn={now?.m === 'tap' ? now.at : 0} />
        {!quietPal && <Bits of={signatureOf(id).bit} turn={now?.m === 'win' ? now.at : 0} />}
        {asleep && <i className="buddy__zzz" aria-hidden="true">z</i>}
        {bond.now && <em className="bond-mark">{bond.now.icon}</em>}
      </button>
      {/* Who it is and how rare, for as long as the game goes on. */}
      <span className="buddy__name" aria-hidden="true">
        {krazykAt(k.series, k.i).name}
        <small>{RARITY_LABEL[rarityOf(k.i)]}</small>
      </span>
      {show === 'bubbles' && (now?.m === 'win' || now?.m === 'tap') && [0, 1, 2, 3, 4].map((i) => <i key={i} className="buddy__bubble" style={{ '--i': i } as React.CSSProperties} />)}
      {now?.line && (
        <span className="buddy__say" role="status" key={`s${now.at}`}>
          {(now.m === 'hi' || now.m === 'tap') && (
            <b>
              {krazykAt(k.series, k.i).name} · {RARITY_LABEL[rarityOf(k.i)]}
            </b>
          )}
          {now.line}
        </span>
      )}
    </span>
  );
}
