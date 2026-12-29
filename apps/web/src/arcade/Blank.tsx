import type { DollRarity } from '@krazy/economy';

/** A place on the shelf that waits. Who belongs there is not told before it is caught. */
export const Blank = ({ rarity, size = 76 }: { rarity: DollRarity; size?: number }) => (
  <span className={`blank is-${rarity}`} style={{ width: size, height: size }} aria-hidden="true">
    ?
  </span>
);
