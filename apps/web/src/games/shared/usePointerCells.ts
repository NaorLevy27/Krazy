import { useRef, type PointerEvent } from 'react';

/**
 * Drag across a board of cells marked with data-cell. Touch moves keep targeting the first
 * element, so the cell under the finger is found with elementFromPoint.
 */
export function usePointerCells(handlers: {
  onStart(cell: number): void;
  onEnter(cell: number): void;
  onEnd?(): void;
}) {
  const active = useRef(false);
  const last = useRef(-1);

  const cellAt = (x: number, y: number): number => {
    const el = document.elementFromPoint(x, y)?.closest('[data-cell]');
    return el ? Number(el.getAttribute('data-cell')) : -1;
  };

  return {
    onPointerDown(e: PointerEvent) {
      const cell = cellAt(e.clientX, e.clientY);
      if (cell < 0) return;
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      active.current = true;
      last.current = cell;
      handlers.onStart(cell);
    },
    onPointerMove(e: PointerEvent) {
      if (!active.current) return;
      const cell = cellAt(e.clientX, e.clientY);
      if (cell < 0 || cell === last.current) return;
      last.current = cell;
      handlers.onEnter(cell);
    },
    onPointerUp() {
      if (!active.current) return;
      active.current = false;
      last.current = -1;
      handlers.onEnd?.();
    },
    onPointerCancel() {
      active.current = false;
      last.current = -1;
      handlers.onEnd?.();
    },
  };
}
