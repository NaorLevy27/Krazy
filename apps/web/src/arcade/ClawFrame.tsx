import { IconBack } from '@krazy/ui';
import { useNavigate } from 'react-router-dom';
import { originOr } from '../app/places';
import { WalletCoins } from '../components/WalletCoins';

/** The machine while it is still being brought: the same frame, lit, so nothing is ever a dark screen. */
export function ClawFrame() {
  const navigate = useNavigate();
  return (
    <div className="page mach" style={{ '--claw': '#ff5ca8' } as React.CSSProperties}>
      <header className="mach__top">
        <button className="icon-btn" onClick={() => navigate(originOr('/arcade'))} aria-label="חזרה">
          <IconBack />
        </button>
        <h1>מכונת המנוף</h1>
        <WalletCoins />
      </header>
      <div className="mach__glass is-deep">
        <div className="mach__warm" role="status">
          <span aria-hidden="true">🕹️</span>
          מדליקים את המכונה…
        </div>
      </div>
      <p className="mach__say" />
      <div className="mach__pad is-stick is-off" dir="ltr">
        <button className="mach__go" disabled />
      </div>
    </div>
  );
}
