import { CurrencyIndicator } from '@krazy/ui';
import { useEffect, useState } from 'react';
import { useWallet } from '../app/wallet';

/** The star counter, with a "−N ★" that drifts off it the moment something is bought. */
export function WalletStars() {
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
      <CurrencyIndicator amount={wallet.stars} />
      {float && (
        <span key={float.at} className="wallet-stars__spend" aria-hidden="true">
          −{float.amount} ★
        </span>
      )}
    </span>
  );
}
