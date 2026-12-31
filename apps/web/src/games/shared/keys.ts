import { onTabbed } from '../../app/tabbed';
import { heKey } from './layout';

/*
 * A computer's own keys, for the games that listen for them. A Hebrew letter is read by where its
 * key is, so it makes no difference which language the keyboard was left in.
 */
const busy = () => document.querySelector('.sheet.is-open, .drw.is-open') !== null;
/** Typed into a field, or meant for the browser, or for a sheet that is open over the board. */
const elsewhere = (e: KeyboardEvent) => e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof HTMLElement && e.target.matches('input, textarea, select')) || busy();

export const isHebrew = (c: string) => /^[א-ת]$/.test(c);
/** What was pressed: a Hebrew letter, "back", "enter", a digit or an arrow as it is; '' for anything else. */
export function keyOf(e: KeyboardEvent): string {
  if (elsewhere(e)) return '';
  if (e.key === 'Backspace' || e.key === 'Delete') return 'back';
  if (e.key === 'Enter') {
    // A button reached with Tab keeps its Enter. One that was only clicked would press itself again.
    if (onTabbed(e)) return '';
    e.preventDefault();
    return 'enter';
  }
  if (e.key.startsWith('Arrow')) return e.preventDefault(), e.key;
  if (e.key.length !== 1) return '';
  const he = heKey(e.key);
  return isHebrew(he) ? he : /^[0-9.]$/.test(e.key) ? e.key : '';
}
