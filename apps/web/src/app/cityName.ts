/** The city's name, set on the city screen; shared with the profile. */
export const CITY_NAME_KEY = 'krazy.world.name';
export const DEFAULT_CITY_NAME = 'העולם שלי';

export function cityName(): string {
  try {
    return localStorage.getItem(CITY_NAME_KEY) || DEFAULT_CITY_NAME;
  } catch {
    return DEFAULT_CITY_NAME;
  }
}
