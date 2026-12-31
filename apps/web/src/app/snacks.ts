import { useEffect, useState } from 'react';
import { useOnline } from '../online/account';
import { friendRoom } from '../online/rooms';
import { foundFrom } from './camp';
import { useWallet } from './wallet';

/** A snack some friend left in my garden and I did not take yet. Their cards are asked for once in a few minutes. */
export function useSnack(): { readonly id: string; readonly name: string } | null {
  const { social } = useOnline(), { bonusIds, ready } = useWallet(), me = social?.me.id, friends = (social?.friends ?? []).slice(0, 8), ids = friends.map((f) => f.id).join();
  const [found, setFound] = useState<{ id: string; name: string } | null>(null);
  useEffect(() => {
    if (!me || !ready) return;
    let live = true;
    setFound(null);
    void (async () => {
      for (const f of friends) {
        const card = await friendRoom(f.id).catch(() => null), id = foundFrom(card, f.id, me, bonusIds);
        if (!live) return;
        if (id) return setFound({ id, name: f.name });
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, ids, bonusIds, ready]);
  return found;
}
