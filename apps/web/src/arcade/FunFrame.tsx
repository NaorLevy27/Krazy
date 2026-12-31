import { funById, type FunId } from '@krazy/economy';
import { IconBack } from '@krazy/ui';
import { useCallback, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { originOr } from '../app/places';
import { sfx } from '../app/sound';
import { buzz } from '../app/haptics';
import { useWallet } from '../app/wallet';
import { Coins } from '../components/Coin';
import { WalletCoins } from '../components/WalletCoins';

export type Stage = 'ready' | 'on' | 'over';
/** Paying, the end of a go and its tickets: the same for every ticket machine. */
export function useFun(id: FunId) {
  const wallet = useWallet();
  const [stage, setStage] = useState<Stage>('ready');
  const [got, setGot] = useState(0);
  const start = async () => {
    if (stage === 'on' || !(await wallet.play(id))) return false;
    sfx.coinIn();
    buzz(14);
    setGot(0);
    setStage('on');
    return true;
  };
  const { won } = wallet;
  const end = useCallback(
    (tickets: number) => {
      setGot(tickets);
      setStage('over');
      void won(id, tickets);
      sfx.reveal(tickets >= 15 ? 'wonderful' : tickets >= 6 ? 'rare' : 'common');
      buzz([20, 30, 40]);
    },
    [won, id],
  );
  return { stage, got, start, end };
}

export function FunFrame({ id, stage, got, onStart, children, note, live }: { id: FunId; stage: Stage; got: number; onStart(): void; children: ReactNode; note: ReactNode; live?: ReactNode }) {
  const f = funById(id)!;
  const navigate = useNavigate();
  const { coins, tickets } = useWallet();
  const can = coins >= f.price;
  return (
    <div className={`page mach fun is-${id}`}>
      <header className="mach__top">
        <button className="icon-btn" onClick={() => navigate(originOr('/arcade'))} aria-label="חזרה">
          <IconBack />
        </button>
        <h1>{f.name}</h1>
        <WalletCoins />
      </header>
      <p className="fun__tickets">
        יש לך {tickets} 🎟️ · <button onClick={() => navigate('/arcade/prizes')}>לדלפק ←</button>
      </p>
      {children}
      <p className="mach__say" role="status">
        {stage === 'over' ? (
          <b className="fun__got">{got ? <><bdi dir="ltr">+{got}</bdi> 🎟️</> : 'הפעם בלי כרטיסים'}</b>
        ) : stage === 'on' ? (
          live
        ) : (
          note
        )}
      </p>
        <div className={`mach__pad ${stage === 'on' ? 'is-off' : ''}`}>
          <button className="mach__go" disabled={!can || stage === 'on'} onClick={onStart}>
            <b>{stage === 'over' ? 'עוד סיבוב' : 'להתחיל'}</b>
            <small>{can ? <Coins n={f.price} /> : <>חסרים <Coins n={f.price - coins} /></>}</small>
          </button>
        </div>
    </div>
  );
}
