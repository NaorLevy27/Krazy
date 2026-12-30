import { useEffect, useState } from 'react';
import { readCard, type RoomCard } from '../app/room';
import { rpc } from './account';

/* Friends' arcades as they last wrote them, asked for once in a while. */
const kept = new Map<string, { at: number; card: RoomCard | null }>();
const FRESH = 5 * 60_000;
export async function friendRoom(id: string): Promise<RoomCard | null> {
  const had = kept.get(id);
  if (had && Date.now() - had.at < FRESH) return had.card;
  const card = readCard(await rpc<unknown>('kz_room', { p_friend: id }));
  kept.set(id, { at: Date.now(), card });
  return card;
}
/** Null while it is on its way, and when there is none. */
export function useFriendRoom(id: string | null): RoomCard | null {
  const [card, setCard] = useState<RoomCard | null>(null);
  useEffect(() => {
    let live = true;
    setCard(null);
    if (id) void friendRoom(id).then((c) => live && setCard(c), () => undefined);
    return () => {
      live = false;
    };
  }, [id]);
  return card;
}
