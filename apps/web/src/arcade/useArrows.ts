import { useEffect, useRef } from 'react';
import { onTabbed } from '../app/tabbed';
import { COLS, free, type Walker } from './walk';

const WAYS: Readonly<Record<string, readonly [number, number]>> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
/** Walking with the arrows or WASD, for as long as they are held, and Enter for whatever one stands by. */
export function useArrows(me: { readonly current: Walker }, solid: Uint8Array, step: (to: readonly [number, number]) => void, enter: (at: readonly [number, number]) => void, off = false): void {
  const now = useRef({ solid, step, enter, off });
  now.current = { solid, step, enter, off };
  useEffect(() => {
    const held = new Set<string>();
    let timer = 0;
    const busy = (e?: KeyboardEvent) => now.current.off || document.querySelector('.sheet.is-open, .drw.is-open, .reveal') !== null || (e?.target instanceof HTMLElement && e.target.matches('input, textarea')) || (e?.key === 'Enter' && onTabbed(e));
    const go = () => {
      const w = me.current, q = now.current;
      if (busy()) return stop();
      if (w.way.length > 1) return;
      const [x, y] = w.way[0] ?? [Math.round(w.x), Math.round(w.y)], sum = [...held].reduce((n, k) => [n[0]! + WAYS[k]![0], n[1]! + WAYS[k]![1]], [0, 0]), dx = Math.sign(sum[0]!), dy = Math.sign(sum[1]!);
      // Along a wall it slides, and it never cuts a corner.
      const ways = dx && dy ? (free(q.solid, x + dx, y) && free(q.solid, x, y + dy) ? [[dx, dy], [dx, 0], [0, dy]] : [[dx, 0], [0, dy]]) : [[dx, dy]];
      const to = ways.find(([i, j]) => (i || j) && x + i! < COLS && free(q.solid, x + i!, y + j!));
      if (to) q.step([x + to[0]!, y + to[1]!]);
    };
    const stop = () => {
      held.clear();
      window.clearInterval(timer);
      timer = 0;
    };
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || busy(e)) return;
      if (e.key === 'Enter' && !e.repeat) {
        const w = me.current;
        e.preventDefault();
        return now.current.enter([Math.round(w.x), Math.round(w.y)]);
      }
      if (!WAYS[e.code]) return;
      e.preventDefault();
      if (held.has(e.code)) return;
      held.add(e.code);
      go();
      if (!timer) timer = window.setInterval(go, 70);
    };
    const up = (e: KeyboardEvent) => {
      held.delete(e.code);
      if (!held.size) stop();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', stop);
    return () => {
      stop();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', stop);
    };
  }, [me]);
}
