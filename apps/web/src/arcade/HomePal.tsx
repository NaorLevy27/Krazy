import { bondOf, krazykAt, RARITY_LABEL, rarityOf } from '@krazy/economy';
import type { KrazykFace } from '@krazy/ui';
import { useEffect, useRef, useState } from 'react';
import { sfx } from '../app/sound';
import { useWallet } from '../app/wallet';
import { middleOf, playAct } from './act';
import { useBuddy } from './Buddy';
import { Performer } from './Performer';
import { signatureOf } from './signatures';

/** It comes in its own way once a visit, or when another one was chosen. */
let came = '';
/** The companion at home: waits in its own way, and a tap plays its trick over the whole screen. */
export function HomePal() {
  const k = useBuddy(), { purchases } = useWallet();
  const key = k ? `${k.series}:${k.i}` : '';
  const [enter] = useState(() => key !== '' && came !== key), [turn, setTurn] = useState(0), [line, setLine] = useState(''), [face, setFace] = useState<KrazykFace>('');
  const body = useRef<HTMLButtonElement>(null);
  const sign = key ? signatureOf(key) : null;
  useEffect(() => {
    if (!sign || came === key) return;
    came = key;
    setLine(sign.hi);
  }, [key, sign]);
  useEffect(() => {
    if (!line) return;
    const t = window.setTimeout(() => setLine(''), 3_200);
    return () => window.clearTimeout(t);
  }, [line, turn]);
  useEffect(() => {
    const t = window.setInterval(() => (setFace('blink'), window.setTimeout(() => setFace(''), 140)), 3_600);
    return () => window.clearInterval(t);
  }, []);
  if (!k || !sign) return null;
  const bond = bondOf(purchases, key), who = krazykAt(k.series, k.i);
  const tap = () => {
    setTurn((n) => n + 1);
    setLine(sign.tap);
    sfx.voice(key, true, k.form);
    playAct(k.series, k.i, middleOf(body.current), k.form);
  };
  return (
    <button ref={body} className={`hx__pal idle-${sign.idle} ${enter ? `in-${sign.enter}` : ''}`} style={{ '--big': 1 + Math.min(3, bond.rank) * 0.06 } as React.CSSProperties} onClick={tap} aria-label={`${who.name}, ${RARITY_LABEL[rarityOf(k.i)]}. להפעיל את הטריק`}>
      <span className="hx__body">
        <Performer machine={k.series} i={k.i} how={k.how} form={k.form} face={face} size={112} turn={turn} />
      </span>
      {bond.now && <em className="bond-mark">{bond.now.icon}</em>}
      <small>{who.name}</small>
      {line && (
        <span className="hx__say" role="status" key={`${line}${turn}`}>
          {line}
        </span>
      )}
    </button>
  );
}
