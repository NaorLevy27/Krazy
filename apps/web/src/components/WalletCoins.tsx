import { useEffect, useState } from 'react';
import { useWallet } from '../app/wallet';
import { coinsShort, coinsText, IconCoin } from './Coin';

/** The coin counter, with a "−N" that drifts off it the moment something is bought. */
export function WalletCoins({ hold }: { /** Coins that were put in a machine and are not spent yet: already off the count. */ hold?: number } = {}) {
  const wallet = useWallet();
  const [float, setFloat] = useState<{ amount: number; at: number } | null>(null);
  useEffect(() => {
    if (!hold) return;
    const at = Date.now(), t = window.setTimeout(() => setFloat((f) => (f?.at === at ? null : f)), 1200);
    setFloat({ amount: hold, at });
    return () => window.clearTimeout(t);
  }, [hold]);
  useEffect(() => {
    // A machine that holds them has shown them leave.
    if (hold !== undefined) return;
    const s = wallet.spent;
    if (!s || Date.now() - s.at > 1200) return;
    setFloat(s);
    const t = window.setTimeout(() => setFloat(null), 1200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallet.spent]);
  return (
    <span className="wallet-stars">
      <span className="k-currency" aria-label={`${coinsText(wallet.coins - (hold ?? 0))} מטבעות`}>
        <IconCoin size={17} />
        <span className="k-currency__amount">{hold === undefined ? coinsShort(wallet.coins) : coinsText(wallet.coins - hold)}</span>
      </span>
      {float && (
        <span key={float.at} className="wallet-stars__spend" aria-hidden="true" dir="ltr">
          −{coinsText(float.amount)}
        </span>
      )}
    </span>
  );
}
