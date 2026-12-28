import { useEffect, useRef, type KeyboardEvent } from 'react';

/**
 * A row of tabs or chips that scrolls sideways. Marks the side that has more to see (the CSS fades
 * it), keeps the chosen one in view, and lets the arrow keys move between them.
 */
export function useRail<T extends HTMLElement>(chosen: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mark = () => {
      const hidden = el.scrollWidth - el.clientWidth, at = Math.abs(el.scrollLeft);
      el.dataset.more = hidden < 4 ? '' : at < 4 ? 'end' : at > hidden - 4 ? 'start' : 'both';
    };
    mark();
    el.addEventListener('scroll', mark, { passive: true });
    const size = new ResizeObserver(mark);
    size.observe(el);
    return () => {
      el.removeEventListener('scroll', mark);
      size.disconnect();
    };
  }, [chosen]);
  useEffect(() => {
    const el = ref.current, on = el?.querySelector<HTMLElement>('.is-on');
    if (!el || !on) return;
    const a = on.getBoundingClientRect(), b = el.getBoundingClientRect(), room = 36;
    const by = a.left < b.left + room ? a.left - b.left - room : a.right > b.right - room ? a.right - b.right + room : 0;
    if (by) el.scrollBy({ left: by, behavior: 'smooth' });
  }, [chosen]);
  const onKeyDown = (e: KeyboardEvent<T>) => {
    // Right to left: the left arrow goes on.
    const step = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0;
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button')];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    const to = e.key === 'Home' ? all[0] : e.key === 'End' ? all[all.length - 1] : all[i + step];
    if (i < 0 || !to) return;
    e.preventDefault();
    to.focus();
    to.click();
  };
  return { ref, onKeyDown };
}
