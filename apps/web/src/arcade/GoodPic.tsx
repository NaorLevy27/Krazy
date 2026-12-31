import type { RoomGood } from '@krazy/economy';
import { PIECE, piece, type PieceId } from '@krazy/ui';
import { useMemo } from 'react';
import '../styles/room.css';

/** A thing for the arcade: a piece of furniture as it stands there, or a patch of a floor, a wall or a light. */
export function GoodPic({ g, size = 56 }: { g: Pick<RoomGood, 'kind' | 'id'>; size?: number }) {
  const src = useMemo(() => (g.kind === 'item' ? piece(g.id as PieceId).toDataURL() : ''), [g.kind, g.id]);
  if (!src) return <i className={`swatch is-${g.id}`} style={{ width: size, height: size * 0.76, display: 'block' }} aria-hidden="true" />;
  const { w, h } = PIECE[g.id as PieceId], k = Math.min(size / w, size / h);
  return <img className="kzk" src={src} width={w * k} height={h * k} alt="" />;
}
