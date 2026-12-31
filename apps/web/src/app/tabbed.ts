/*
 * Whether the button in focus was reached with Tab, and so waits for its Enter. One that was only
 * clicked keeps the focus too, and the browser marks both the same once any key is pressed.
 */
let byTab = false;
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => e.key === 'Tab' && (byTab = true), true);
  window.addEventListener('pointerdown', () => (byTab = false), true);
}
export const onTabbed = (e: KeyboardEvent): boolean => byTab && e.target instanceof HTMLElement && e.target.matches('button, a');
