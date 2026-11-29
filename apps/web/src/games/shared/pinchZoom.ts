/*
 * Pinch to zoom on every board: two fingers zoom (up to 4×) and pan the board; one finger keeps
 * playing. Pinched back to about 1×, the board snaps home. Works on the stage of any game view
 * (.pz__stage) and on Sudoku's board.
 */

const STAGES = ".pz__stage, .sdk-zoom";
const MAX = 4;

let pinching = false;
/** True while two fingers are on a board: cell handlers ignore touches then. */
export const isPinching = () => pinching;

interface Zoom {
  scale: number;
  x: number;
  y: number;
}
const zooms = new WeakMap<HTMLElement, Zoom>();

/** The element that gets transformed: the stage's first child (the board itself). */
const contentOf = (stage: HTMLElement) =>
  (stage.firstElementChild as HTMLElement | null) ?? stage;

function apply(el: HTMLElement, z: Zoom) {
  el.style.transformOrigin = "0 0";
  el.style.transform =
    z.scale === 1 ? "" : `translate(${z.x}px, ${z.y}px) scale(${z.scale})`;
  el.parentElement?.classList.toggle("is-zoomed", z.scale !== 1);
}

const dist = (a: Touch, b: Touch) =>
  Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
const mid = (a: Touch, b: Touch) => ({
  x: (a.clientX + b.clientX) / 2,
  y: (a.clientY + b.clientY) / 2,
});

/** Attaches pinch handling under root; returns a cleanup. */
export function attachPinchZoom(root: HTMLElement): () => void {
  let el: HTMLElement | null = null;
  let start = { d: 1, m: { x: 0, y: 0 }, z: { scale: 1, x: 0, y: 0 } as Zoom };
  // The board's untransformed box, measured when the pinch begins.
  let box = { left: 0, top: 0, w: 1, h: 1 };

  const onStart = (e: TouchEvent) => {
    if (e.touches.length !== 2) return;
    const stage = (e.target as Element).closest?.(STAGES) as HTMLElement | null;
    if (!stage || !root.contains(stage)) return;
    el = contentOf(stage);
    pinching = true;
    const [a, b] = [e.touches[0]!, e.touches[1]!];
    start = {
      d: dist(a, b),
      m: mid(a, b),
      z: { ...(zooms.get(el) ?? { scale: 1, x: 0, y: 0 }) },
    };
    const r = el.getBoundingClientRect();
    box = {
      left: r.left - start.z.x,
      top: r.top - start.z.y,
      w: r.width / start.z.scale,
      h: r.height / start.z.scale,
    };
    e.preventDefault();
  };

  const onMove = (e: TouchEvent) => {
    if (!el || !pinching || e.touches.length < 2) return;
    e.preventDefault();
    const [a, b] = [e.touches[0]!, e.touches[1]!];
    const m = mid(a, b);
    const scale = Math.min(
      MAX,
      Math.max(1, start.z.scale * (dist(a, b) / start.d)),
    );
    // Keep the point under the fingers' midpoint fixed while scaling, and follow the midpoint.
    const ox = start.m.x - box.left,
      oy = start.m.y - box.top;
    const k = scale / start.z.scale;
    const clamp = (v: number, size: number) =>
      Math.min(0, Math.max(size - size * scale, v));
    const z: Zoom = {
      scale,
      x: clamp(ox - (ox - start.z.x) * k + (m.x - start.m.x), box.w),
      y: clamp(oy - (oy - start.z.y) * k + (m.y - start.m.y), box.h),
    };
    if (scale < 1.04) Object.assign(z, { scale: 1, x: 0, y: 0 });
    zooms.set(el, z);
    apply(el, z);
  };

  const onEnd = (e: TouchEvent) => {
    if (e.touches.length >= 2) return;
    // Lift both fingers before cells take touches again.
    if (e.touches.length === 0) window.setTimeout(() => (pinching = false), 80);
  };

  root.addEventListener("touchstart", onStart, { passive: false });
  root.addEventListener("touchmove", onMove, { passive: false });
  root.addEventListener("touchend", onEnd);
  root.addEventListener("touchcancel", onEnd);
  return () => {
    root.removeEventListener("touchstart", onStart);
    root.removeEventListener("touchmove", onMove);
    root.removeEventListener("touchend", onEnd);
    root.removeEventListener("touchcancel", onEnd);
    pinching = false;
  };
}
