import { cleanAvatar } from '@krazy/economy';
import { AvatarArt } from '../world/AvatarArt';

/** Friends' outfits are theirs: shown whatever is owned here. */
const ALL_WEAR = { has: () => true } as unknown as ReadonlySet<string>;

/** A player's face in a circle, or the whole figure. */
export function Face({ avatar, full = false, cheer = false }: { avatar: unknown; full?: boolean; cheer?: boolean }) {
  return (
    <svg className={full ? 'figure' : 'face'} viewBox={full ? '-26 -84 52 90' : '-18 -72 36 36'} aria-hidden="true">
      <AvatarArt a={cleanAvatar(avatar as never, ALL_WEAR)} mayor={false} cheer={cheer} />
    </svg>
  );
}
