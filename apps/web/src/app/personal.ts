/**
 * The personal layer. Her name goes here; leave it empty and the header shows only the greeting.
 */
export const PLAYER_NAME = '';

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'בוקר טוב';
  if (h >= 12 && h < 17) return 'צהריים טובים';
  if (h >= 17 && h < 22) return 'ערב טוב';
  return 'לילה טוב';
}

/**
 * Lines the city's residents sometimes say, written by you. They turn up among the everyday
 * chatter now and then, like little notes hidden around the city. Leave empty for none.
 * Example: 'מישהו ביקש למסור לך שהוא מת עלייך'
 */
export const CITY_LINES: readonly string[] = [];
