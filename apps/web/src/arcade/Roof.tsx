import { MASTERY, WING_AT } from '@krazy/economy';
import { useMemo } from 'react';
import { Navigate } from 'react-router-dom';
import { PLAIN, saveLook, useMyRoom } from '../app/room';
import { useWallet } from '../app/wallet';
import { RoomView } from './Room';

/** The penthouse over the arcade: the best machines only, and a look of its own. Built like the part below. */
export function Roof() {
  const { ready } = useWallet(), room = useMyRoom();
  const look = useMemo(() => ({ ...PLAIN, floor: 'space', wall: 'night', light: 'dusk', neon: '#ffd23f', sign: 'PENTHOUSE', ...room.look.roof }), [room.look.roof]);
  // Everything from below may stand here too, and waits in the store until it is taken out.
  const up = useMemo(() => ({ ...room, look: { ...look, stored: look.stored.length || room.look.roof?.stored ? look.stored : room.decor }, machines: room.machines.filter((m) => m.rank >= MASTERY.length - 1) }), [room, look]);
  if (!ready) return null;
  if (room.machines.length < WING_AT.roof) return <Navigate to="/arcade" replace />;
  return <RoomView room={up} mine roof save={(change) => saveLook({ roof: { ...up.look, ...change } })} />;
}
