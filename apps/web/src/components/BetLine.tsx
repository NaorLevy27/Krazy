import { useBets } from '../online/bets';
import { Coins } from './Coin';

/** In the room and after it: the bet both agreed on, if there is one. */
export function BetLine({ duel, outcome }: { duel: string; outcome?: 'won' | 'lost' | 'draw' }) {
  const bet = useBets().find((b) => b.duel === duel && b.taken);
  if (!bet) return null;
  return (
    <p className="bet-line">
      🤝 {outcome === 'won' ? 'ההימור שלך!' : outcome === 'lost' ? 'ההימור הלך לצד השני' : outcome === 'draw' ? 'תיקו, ההימור בטל' : 'משחקים על'} {outcome !== 'draw' && <Coins n={bet.amount} sign={outcome === 'won' ? '+' : outcome === 'lost' ? '−' : ''} size={15} />}
    </p>
  );
}
