import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { coinsShort, coinsText, IconCoin } from './Coin';
import '../styles/nav.css';

/** Coins and the shop, in the same corner of every tab. */
export function Purse() {
  const { coins, spent } = useWallet();
  const navigate = useNavigate();
  const [gone, setGone] = useState<{ amount: number; at: number } | null>(null);
  useEffect(() => {
    if (!spent || Date.now() - spent.at > 1200) return;
    setGone(spent);
    const t = window.setTimeout(() => setGone(null), 1200);
    return () => window.clearTimeout(t);
  }, [spent]);
  return (
    <button className="purse" onClick={() => navigate('/shop')} aria-label={`${coinsText(coins)} מטבעות. לחנות`}>
      <span>
        <IconCoin size={16} />
        {coinsShort(coins)}
      </span>
      <b>+ חנות</b>
      {gone && (
        <span key={gone.at} className="wallet-stars__spend" aria-hidden="true" dir="ltr">
          −{coinsText(gone.amount)}
        </span>
      )}
    </button>
  );
}
