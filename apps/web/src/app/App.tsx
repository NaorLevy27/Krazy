import { CountdownApp } from '../countdown/CountdownApp';
import { FullApp } from './FullApp';

/**
 * Until the evening before her birthday the site is built as the countdown alone
 * (VITE_COUNTDOWN_ONLY=1): FullApp is swapped for an empty stub at build time, so none of
 * Krazy's own screens are on the site to be found.
 */
export function App() {
  return import.meta.env.VITE_COUNTDOWN_ONLY === '1' ? <CountdownApp /> : <FullApp />;
}
