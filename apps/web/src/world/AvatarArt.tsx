import { wearById, type Avatar } from '@krazy/economy';
import { PixelPortrait, type PixelLook, type PixelPiece } from '@krazy/ui';

const art = (id: string | null | undefined): PixelPiece | undefined => (id ? wearById(id)?.art : undefined);

/** The character as the pixel painter knows it: every piece a shape and its colours. */
export function lookOf(a: Avatar, mayor = false): PixelLook {
  const top = art(a.top) ?? { s: 'tee', c: '#E9A3AE' };
  return {
    skin: a.skin, hair: a.hairColor, style: a.hair, eyes: a.eyes, eyeColor: a.eyeColor, mouth: a.mouth, face: a.face, beard: a.beard,
    top: top.c ?? '#E9A3AE', cut: top.m === 'stripes' ? 'stripes' : top.s, topArt: top, bottom: art(a.bottom), shoes: art(a.shoes),
    hatArt: art(a.hat), glassesArt: art(a.glasses), extraArt: art(a.extra), pet: art(a.pet), aura: art(a.aura), mayor,
  };
}

/**
 * The player's character up close, in the city's pixels: origin at the feet, about 60 units
 * tall and room for a hat above. Used big in the wardrobe, on Home, in the profile and in conversations.
 * `mayor`: the sash and medal of the old city, kept for the pictures that ask for it.
 */
export function AvatarArt({ a, cheer = false, mayor = false, wave = false, sit = false }: { a: Avatar; cheer?: boolean; mayor?: boolean; wave?: boolean; sit?: boolean }) {
  return (
    <g className={cheer ? 'avatar is-cheer' : 'avatar'}>
      {!sit && <ellipse cx={0} cy={0} rx={16} ry={4} fill="rgba(94,66,59,0.18)" />}
      <PixelPortrait look={lookOf(a, mayor)} pose={cheer ? 'cheer' : sit ? 'sit' : 'stand'} wave={wave} />
    </g>
  );
}
