/*
 * A tap felt in the hand. Android phones vibrate. An iPhone gives web apps no vibration at all;
 * the one thing it does have is the small tick of its own switch, so a hidden one is flipped.
 * It may do nothing, and nothing depends on it: movement, light and sound carry the moment.
 */
import { hapticsOn, stronger } from './settings';

let toggle: HTMLLabelElement | null = null;
export function buzz(pattern: number | readonly number[] = 12): void {
  if (!hapticsOn()) return;
  try {
    if (typeof navigator.vibrate === 'function') return void navigator.vibrate(stronger(pattern));
    if (!toggle) {
      toggle = document.createElement('label');
      toggle.setAttribute('aria-hidden', 'true');
      toggle.style.cssText = 'position:fixed;left:-99px;opacity:0;pointer-events:none';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      toggle.append(input);
      document.body.append(toggle);
    }
    toggle.click();
  } catch {
    // Not felt: fine.
  }
}
