import { trickOf, type KTrick } from '@krazy/economy';
import type { KrazykFace, KrazykForm, KrazykLight } from '@krazy/ui';
import { useEffect, useRef, useState } from 'react';
import { sfx } from '../app/sound';
import { KrazykPic } from './KrazykPic';

/** Faces of each trick: which one, and until when in milliseconds. */
export const ACT: Readonly<Record<KTrick, readonly (readonly [KrazykFace, number])[]>> = {
  hop: [['happy', 900], ['blink', 1050]],
  doze: [['blink', 1500], ['wow', 2100]],
  sneeze: [['sad', 500], ['blink', 700], ['wow', 1500]],
  dj: [['happy', 2400]],
  look: [['left', 500], ['right', 1000], ['left', 1300], ['blink', 1450], ['right', 1900]],
  dance: [['happy', 2100]],
  bubbles: [['wow', 700], ['happy', 2300]],
  fire: [['sad', 350], ['wow', 1500], ['happy', 2000]],
  lights: [['happy', 2600]],
  king: [['happy', 2600]],
};
const BITS: Partial<Record<KTrick, number>> = { doze: 3, sneeze: 12, dj: 1, bubbles: 9, fire: 10, lights: 5, king: 14 };
export const SOUND: Partial<Record<KTrick, () => void>> = { sneeze: () => window.setTimeout(sfx.pop, 650), dj: () => sfx.reveal('rare'), bubbles: sfx.melt, fire: () => window.setTimeout(sfx.slip, 300), lights: () => sfx.reveal('wonderful'), king: () => sfx.reveal('legendary') };

/** A Krazyk that can do its trick. Each change of `turn` plays it once. */
export function Performer({ machine, i, size, how = '', form = 0, turn, face = '', act, onDone }: { machine: string; i: number; size: number; how?: KrazykLight; form?: KrazykForm; turn: number; face?: KrazykFace; /** Another trick than its own. */ act?: KTrick; onDone?: () => void }) {
  const trick = act ?? trickOf(machine, i);
  const [now, setNow] = useState<{ face: KrazykFace; on: boolean }>({ face: '', on: false });
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!turn) return;
    const acts = ACT[trick], timers: number[] = [];
    setNow({ face: acts[0]![0], on: true });
    SOUND[trick]?.();
    acts.forEach(([, until], n) => timers.push(window.setTimeout(() => (acts[n + 1] ? setNow({ face: acts[n + 1]![0], on: true }) : (setNow({ face: '', on: false }), done.current?.())), until)));
    return () => timers.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);
  return (
    <span className={`perf ${now.on ? `is-${trick}` : ''}`} style={{ '--s': `${size}px` } as React.CSSProperties}>
      <span className="perf__body" key={turn}>
        <KrazykPic machine={machine} i={i} how={how} form={form} face={now.on ? now.face : face} size={size} mute />
      </span>
      {now.on && Array.from({ length: BITS[trick] ?? 0 }, (_, n) => <i key={`${turn}${n}`} aria-hidden="true" style={{ '--n': n, '--a': `${(n * 137) % 360}deg` } as React.CSSProperties}>{trick === 'doze' ? 'z' : ''}</i>)}
    </span>
  );
}
