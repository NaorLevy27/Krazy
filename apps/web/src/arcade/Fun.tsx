import { campItem, readKrazyk, type CampGameId, type ShowId } from '@krazy/economy';
import { localDay } from '@krazy/game-sdk';
import { createPortal } from 'react-dom';
import type { CampOne } from '../app/camp';
import { useForms } from '../app/forms';
import { useWallet } from '../app/wallet';
import { CampGame } from './CampGames';
import { Show } from './Show';
import '../styles/camp.css';

export type FunId = { readonly game: CampGameId } | { readonly show: ShowId };
/** A Krazyk of mine as it looks now. */
export function useOne(): (key: string) => CampOne {
  const { shelf } = useWallet(), forms = useForms();
  return (key) => ({ key, form: forms(key), shine: shelf.shining.has(key) });
}
/** A day of play brings one closer, once; and once more for the thing it loves. */
export function useEarn(): (key: string, loved?: boolean) => void {
  const { buyOnce, shelf } = useWallet();
  return (key, loved = false) => void (shelf.count.has(key) && readKrazyk(key) && buyOnce(campItem(key, localDay(), loved), 0));
}
/** A game or a show, over the place one is in: closing it leaves one where one was. */
export function Fun({ what, who, others, onClose }: { what: FunId; who: string; others: readonly string[]; onClose(): void }) {
  const one = useOne(), earn = useEarn();
  return createPortal(
    <div className="fun" role="dialog" aria-modal="true">
      {'game' in what ? (
        <CampGame id={what.game} who={one(who)} onEarn={(loved) => (earn(who), loved && earn(who, true))} onClose={onClose} />
      ) : (
        <Show id={what.show} who={one(who)} others={others.filter((k) => k !== who).slice(0, 2).map((k) => ({ ...one(k), of: null }))} onEarn={() => earn(who)} onClose={onClose} />
      )}
    </div>,
    document.body,
  );
}
