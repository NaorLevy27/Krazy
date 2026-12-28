import { useEffect } from 'react';

/*
 * While the phone's keyboard is up, only the part of the screen above it is left. iPhones
 * neither shrink the page nor say so: they slide it, and the board ends up under the keyboard
 * or off the top. So the play screen is told exactly which part is in sight, and fits itself
 * into it (.kb-open in styles/app.css).
 *
 * --kb: how much is covered; --vvh and --vvt: the height and top of what is in sight.
 */

const TYPES = new Set(['text', 'search', 'tel', 'url', 'email', 'number', 'password']);
const takesText = (el: Element | null) => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && TYPES.has(el.type));

/** Less than this is a browser's own bar moving, not a keyboard. */
const LEAST = 120;

export function usePhoneKeyboard() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    // Some phones shrink the whole window instead; the tallest it was, at this width, tells.
    let full = window.innerHeight, width = window.innerWidth;
    let frame = 0;
    const read = () => {
      if (window.innerWidth !== width) [full, width] = [window.innerHeight, window.innerWidth];
      full = Math.max(full, window.innerHeight);
      const up = takesText(document.activeElement) && vv.scale < 1.05 && full - vv.height > LEAST;
      root.classList.toggle('kb-open', up);
      root.style.setProperty('--kb', `${up ? Math.max(0, Math.round(window.innerHeight - vv.height)) : 0}px`);
      root.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
      root.style.setProperty('--vvt', `${up ? Math.max(0, Math.round(vv.offsetTop)) : 0}px`);
    };
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    // The keyboard slides in after the focus, and not every phone reports the last step.
    let late = 0;
    const onFocus = () => {
      soon();
      window.clearTimeout(late);
      late = window.setTimeout(read, 350);
    };
    vv.addEventListener('resize', soon);
    vv.addEventListener('scroll', soon);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onFocus);
    onFocus();
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(late);
      vv.removeEventListener('resize', soon);
      vv.removeEventListener('scroll', soon);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onFocus);
      root.classList.remove('kb-open');
      for (const v of ['--kb', '--vvh', '--vvt']) root.style.removeProperty(v);
    };
  }, []);
}
