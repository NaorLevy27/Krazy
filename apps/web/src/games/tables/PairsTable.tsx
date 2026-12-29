import { useEffect, useState, type CSSProperties } from 'react';
import type { PairsTable as State } from '../../online/table';
import '../pairs/pairs.css';

const COLS: Readonly<Record<number, number>> = { 16: 4, 20: 4, 24: 4, 30: 5, 36: 6 };

/** One board for two. Whose turn it is shows above; a pair keeps the colour of whoever found it. */
export function PairsTable({ t, me, rival, live, turnOf, onMove }: { t: State; me: string; rival: string; live: boolean; /** Both play on this phone: whose turn it is, by name. */ turnOf?: string; onMove(m: object): Promise<unknown> }) {
  const mine = live && (turnOf !== undefined || t.turn === me);
  // A missed pair, mine or theirs, stays up long enough for both to see.
  const [showing, setShowing] = useState<State['last']>(null);
  const missed = t.last && !t.last.hit ? t.last.seq : 0;
  useEffect(() => {
    if (!missed || !t.last) return setShowing(null);
    setShowing(t.last);
    const timer = window.setTimeout(() => setShowing(null), 1500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missed]);
  const [busy, setBusy] = useState(false);
  const flip = (i: number) => {
    if (!mine || busy || showing) return;
    setBusy(true);
    void onMove({ flip: i }).catch(() => undefined).finally(() => setBusy(false));
  };
  const cols = COLS[t.n] ?? 4;
  return (
    <>
      <p className={`tb__turn ${mine ? 'is-mine' : ''}`} role="status">
        {turnOf ? `התור של ${turnOf}` : !live ? '\u00a0' : mine ? 'התור שלך' : `התור של ${rival}`}
      </p>
      <div className="pz__stage">
        <div className="pr__grid tb__grid" style={{ '--cols': cols, '--rows': t.n / cols } as CSSProperties}>
          {Array.from({ length: t.n }, (_, i) => {
            const miss = showing?.cells.indexOf(i) ?? -1;
            const face = t.faces[i] ?? (miss >= 0 ? showing!.faces[miss] : undefined);
            const owner = t.owners[i];
            return (
              <button key={i} className={`pr__card ${face ? 'is-up' : ''} ${owner ? (owner === me ? 'is-mine' : 'is-theirs') : ''} ${miss >= 0 ? 'is-miss' : ''}`} onClick={() => flip(i)} aria-label={face ? `${face}${owner ? (owner === me ? ', שלי' : `, של ${rival}`) : ''}` : `קלף ${i + 1}, הפוך`}>
                <span className="pr__inner">
                  <span className="pr__back" />
                  <span className="pr__face">{face}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
