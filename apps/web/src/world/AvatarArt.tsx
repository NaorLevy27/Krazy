import type { Avatar } from '@krazy/economy';
import { PixelPortrait, type PixelLook } from '@krazy/ui';

const TOPS: Record<string, string> = { 'tee-rose': '#E9A3AE', 'tee-sage': '#9DBE9A', 'tee-sea': '#9CC3D3', 'tee-cream': '#FBF4EC', stripes: '#FBF4EC', hoodie: '#B9A3D6', dress: '#E9A3AE', overalls: '#8FAFCB' };

/** The character as the city's pixel people see her: same hair, skin and clothes. */
export function lookOf(a: Avatar, mayor = false): PixelLook {
  const cut = a.top === 'dress' || a.top === 'stripes' || a.top === 'hoodie' || a.top === 'overalls' ? a.top : 'tee';
  return { skin: a.skin, hair: a.hairColor, style: a.hair, top: TOPS[a.top] ?? '#E9A3AE', cut, hat: a.hat, glasses: a.glasses, mayor };
}

/**
 * The player's character up close, in the city's pixels: origin at the feet, about 70 units
 * tall. Used big in the wardrobe, on Home, in the profile and in conversations.
 * `mayor`: she runs this town, so by default she wears the sash and the medal.
 */
export function AvatarArt({ a, cheer = false, mayor = true, wave = false, sit = false }: { a: Avatar; cheer?: boolean; mayor?: boolean; wave?: boolean; sit?: boolean }) {
  return (
    <g className={cheer ? 'avatar is-cheer' : 'avatar'}>
      {!sit && <ellipse cx={0} cy={0} rx={16} ry={4} fill="rgba(94,66,59,0.18)" />}
      <PixelPortrait look={{ ...lookOf(a, mayor), extra: a.extra }} pose={cheer ? 'cheer' : sit ? 'sit' : 'stand'} wave={wave} />
    </g>
  );
}
