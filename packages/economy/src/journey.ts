/*
 * The journey, from before the town hall: stars went into one project at a time, each amount a
 * purchase "invest:<project>:<n>", and an opened project left "built:<project>". The city grows
 * through the town hall now. What was built stays; stars that went into a project that never
 * opened are the player's again (the server counts them the same way, in krazy.city_stars).
 */

export const INVEST_PREFIX = 'invest:';
export const BUILT_PREFIX = 'built:';

interface Rec {
  readonly id: string;
  readonly price: number;
}

/** The purchases that count: everything but stars left in a project that never opened. */
export function spentFor<T extends Rec>(purchases: readonly T[]): T[] {
  const built = new Set(purchases.filter((p) => p.id.startsWith(BUILT_PREFIX)).map((p) => p.id.slice(BUILT_PREFIX.length)));
  return purchases.filter((p) => !p.id.startsWith(INVEST_PREFIX) || built.has(p.id.split(':')[1]!));
}
