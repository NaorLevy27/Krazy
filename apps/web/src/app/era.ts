import { resetAll } from '@krazy/storage';
import { invitedBy } from '../online/invite';

/*
 * A new beginning for everyone: the accounts on the server were cleared once, and each phone
 * clears what it kept, once, before the first screen. Otherwise the old stars and city would move
 * into the new account. The next such beginning would take a new name here.
 */
const ERA = '2026-12-28';
const KEY = 'krazy.era';

export async function enterEra(): Promise<void> {
  if (import.meta.env.VITE_COUNTDOWN_ONLY === '1') return;
  try {
    if (localStorage.getItem(KEY) === ERA) return;
    const played = Object.keys(localStorage).some((k) => k.startsWith('krazy.'));
    if (played) await resetAll();
    localStorage.setItem(KEY, ERA);
    if (!played) return;
    // The old settings and account were read as the app loaded: it starts again without them, from
    // its first screen, or from a friend's link.
    if (!invitedBy()) window.history.replaceState(null, '', window.location.pathname);
    window.location.reload();
    await new Promise(() => undefined);
  } catch {
    // Storage is not available now: tried again on the next start.
  }
}
