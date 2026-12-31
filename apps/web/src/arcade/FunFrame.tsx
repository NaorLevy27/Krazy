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
/** A go and what it ends with, the same for every small machine: the first of a day pays, the rest are for fun. */
export function useFun(id: FunId) {
  const { paysToday, won } = useWallet();
  const [stage, setStage] = useState<Stage>('ready');
  const [got, setGot] = useState(0);
  const [paid, setPaid] = useState(false);
  const start = () => {
    if (stage === 'on') return;
    sfx.coinIn();
    buzz(14);
    setGot(0);
    setStage('on');
  };
  const end = useCallback(
    (coins: number) => {
      setGot(coins);
      setPaid(coins > 0 && paysToday(id));
      setStage('over');
      void won(id, coins);
      sfx.reveal(coins >= 375 ? 'wonderful' : coins >= 150 ? 'rare' : 'common');
      buzz([20, 30, 40]);
    },
    [won, paysToday, id],
  );
  return { stage, got, paid, start, end };
}

export function FunFrame({ id, fun, children, note, live }: { id: FunId; fun: ReturnType<typeof useFun>; children: ReactNode; note: ReactNode; live?: ReactNode }) {
  const navigate = useNavigate();
  const { stage, got, paid } = fun, pays = useWallet().paysToday(id);
  return (
    <div className={`page mach fun is-${id}`}>
      <header className="mach__top">
        <button className="icon-btn" onClick={() => navigate(originOr('/arcade'))} aria-label="חזרה">
          <IconBack />
        </button>
        <h1>{funById(id)!.name}</h1>
        <WalletCoins />
      </header>
      <p className="fun__today">{pays ? 'חינם. הסיבוב של היום נותן מטבעות' : 'הפרס של היום כבר אצלך. ממשיכים בשביל הכיף'}</p>
      {children}
      <p className="mach__say" role="status">
        {stage === 'over' ? (
          <b className="fun__got">{paid ? <Coins n={got} sign="+" size={22} /> : got ? `${got} נקודות` : 'הפעם לא פגע'}</b>
        ) : stage === 'on' ? (
          live
        ) : (
          note
        )}
      </p>
      <div className={`mach__pad ${stage === 'on' ? 'is-off' : ''}`}>
        <button className="mach__go" disabled={stage === 'on'} onClick={fun.start}>
          <b>{stage === 'over' ? 'עוד סיבוב' : 'להתחיל'}</b>
          <small>{pays ? 'הסיבוב של היום' : 'בשביל הכיף'}</small>
        </button>
      </div>
    </div>
  );
}
