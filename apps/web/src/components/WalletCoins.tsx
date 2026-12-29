import { useEffect, useState } from 'react';
import { useWallet } from '../app/wallet';
import { coinsShort, coinsText, IconCoin } from './Coin';

/** The coin counter, with a "−N" that drifts off it the moment something is bought. */
export function WalletCoins() {
  const wallet = useWallet();
  const [float, setFloat] = useState<{ amount: number; at: number } | null>(null);
  useEffect(() => {
    const s = wallet.spent;
    if (!s || Date.now() - s.at > 1200) return;
    setFloat(s);
    const t = window.setTimeout(() => setFloat(null), 1200);
    return () => window.clearTimeout(t);
  }, [wallet.spent]);
  return (
    <span className="wallet-stars">
      <span className="k-currency" aria-label={`${coinsText(wallet.coins)} מטבעות`}>
        <IconCoin size={17} />
        <span className="k-currency__amount">{coinsShort(wallet.coins)}</span>
      </span>
      {float && (
        <span key={float.at} className="wallet-stars__spend" aria-hidden="true" dir="ltr">
          −{coinsText(float.amount)}
        </span>
      )}
    </span>
  );
}
