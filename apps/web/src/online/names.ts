/** A player's name inside a Hebrew sentence: kept apart, so a Latin name or a digit doesn't turn the line around. */
export const iso = (name: string) => `\u2068${name}\u2069`;
