import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { isPinching } from './pinchZoom';

/**
 * Drag across a board of cells marked with data-cell. Touch moves keep targeting the first
 * element, so the cell under the finger is found with elementFromPoint.
 */
export function usePointerCells(handlers: { onStart(cell: number): void; onEnter(cell: number): void; onEnd?(): void }) {
  const active = useRef(false);
  const last = useRef(-1);
  // Touches wait a moment before marking anything: a second finger in that time means a pinch.
  const pending = useRef<number | null>(null);
  const fingers = useRef(new Set<number>());

  const cellAt = (x: number, y: number): number => {
    const el = document.elementFromPoint(x, y)?.closest('[data-cell]');
    return el ? Number(el.getAttribute('data-cell')) : -1;
  };

  // From a keyboard: arrows move a marked square, space presses and lifts the "finger", and the
  // arrows drag while it is down. Directions come from where the squares are on the screen.
  const at = useRef(-1);
  const held = useRef(false);
  const mark = (board: Element, cell: number) => {
    board.querySelectorAll('[data-kb]').forEach((el) => el.removeAttribute('data-kb'));
    board.querySelector(`[data-cell="${cell}"]`)?.setAttribute('data-kb', held.current ? 'held' : 'on');
    at.current = cell;
  };
  const STEP: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  return {
    tabIndex: 0,
    onKeyDown(e: KeyboardEvent) {
      const board = e.currentTarget as Element;
      const step = STEP[e.key];
      if (!step && e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      const here = board.querySelector(`[data-cell="${at.current}"]`) ?? board.querySelector('[data-cell]');
      if (!here) return;
      const cell = Number(here.getAttribute('data-cell'));
      if (step) {
        if (at.current < 0) return mark(board, cell);
        const box = here.getBoundingClientRect();
        const next = cellAt(box.left + box.width / 2 + step[0] * box.width * 1.05, box.top + box.height / 2 + step[1] * box.height * 1.05);
        if (next < 0 || next === cell) return;
        if (held.current) handlers.onEnter(next);
        return mark(board, next);
      }
      if (held.current) {
        held.current = false;
        handlers.onEnd?.();
      } else {
        held.current = true;
        handlers.onStart(cell);
      }
      mark(board, cell);
    },
    onBlur(e: { currentTarget: Element }) {
      if (held.current) handlers.onEnd?.();
      held.current = false;
      e.currentTarget.querySelectorAll('[data-kb]').forEach((el) => el.removeAttribute('data-kb'));
    },
    onPointerDown(e: PointerEvent) {
      if (e.pointerType === 'touch') fingers.current.add(e.pointerId);
      if (fingers.current.size > 1 || isPinching()) {
        // Second finger: this is a zoom, not a mark. Drop anything not yet applied.
        if (pending.current !== null) window.clearTimeout(pending.current);
        pending.current = null;
        active.current = false;
        return;
      }
      const cell = cellAt(e.clientX, e.clientY);
      if (cell < 0) return;
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      last.current = cell;
      const begin = () => {
        pending.current = null;
        if (fingers.current.size > 1 || isPinching()) return;
        active.current = true;
        handlers.onStart(cell);
        if (last.current !== cell && last.current >= 0) handlers.onEnter(last.current);
      };
      if (e.pointerType === 'touch') pending.current = window.setTimeout(begin, 70);
      else begin();
    },
    onPointerMove(e: PointerEvent) {
      if (isPinching()) return;
      const cell = cellAt(e.clientX, e.clientY);
      if (pending.current !== null) {
        if (cell >= 0) last.current = cell;
        return;
      }
      if (!active.current) return;
      if (cell < 0 || cell === last.current) return;
      last.current = cell;
      handlers.onEnter(cell);
    },
    onPointerUp(e: PointerEvent) {
      fingers.current.delete(e.pointerId);
      // A quick tap lifts before the wait is over: apply it now.
      if (pending.current !== null) {
        window.clearTimeout(pending.current);
        pending.current = null;
        if (!isPinching() && last.current >= 0) handlers.onStart(last.current);
        last.current = -1;
        handlers.onEnd?.();
        return;
      }
      if (!active.current) return;
      active.current = false;
      last.current = -1;
      handlers.onEnd?.();
    },
    onPointerCancel(e: PointerEvent) {
      fingers.current.delete(e.pointerId);
      if (pending.current !== null) window.clearTimeout(pending.current);
      pending.current = null;
      active.current = false;
      last.current = -1;
      handlers.onEnd?.();
    },
  };
}
