import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { gx } from '../app/settings';
import { useDialogFocus } from './useDialogFocus';

/**
 * One stop on a tour. `target` is a CSS selector (or a list tried in order); the first
 * visible match is lit up and the bubble points at it. No target, or none found on an
 * `optional` step, and the step is a card in the middle of the screen (or skipped).
 */
export interface TourStep {
  readonly target?: string | readonly string[];
  readonly title: string;
  readonly text: ReactNode;
  /** Drop the step when its target isn't on screen (a button that only some games have). */
  readonly optional?: boolean;
}

export interface TourFinish {
  readonly label: string;
  onClick(): void;
}

interface Props {
  readonly open: boolean;
  readonly steps: readonly TourStep[];
  onClose(): void;
  /** An extra button on the last step ("the full guide"). */
  readonly finish?: TourFinish;
  /** What the button that ends it says. */
  readonly start?: string;
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;
const GAP = 14;

function find(target: TourStep['target']): Element | null {
  if (!target) return null;
  for (const sel of typeof target === 'string' ? [target] : target) {
    for (const el of Array.from(document.querySelectorAll(sel))) {
      const r = el.getBoundingClientRect();
      if (r.width > 2 && r.height > 2) return el;
    }
  }
  return null;
}

function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // A target bigger than the screen is lit only where it shows.
  const top = Math.max(6, r.top - PAD);
  const left = Math.max(6, r.left - PAD);
  const bottom = Math.min(vh - 6, r.bottom + PAD);
  const right = Math.min(vw - 6, r.right + PAD);
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

/** Coach marks: dims the screen, lights one thing at a time and explains it. */
export function Tour({ open, steps, onClose, finish, start = 'הבנתי' }: Props) {
  const [live, setLive] = useState<readonly TourStep[]>([]);
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [bubbleH, setBubbleH] = useState(170);
  const bubble = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  useDialogFocus(bubble, open && live.length > 0);

  // On open: keep the steps whose targets are actually here (after a frame, so the page is laid out).
  useEffect(() => {
    if (!open) return;
    setIndex(0);
    setBox(null);
    const id = requestAnimationFrame(() => setLive(steps.filter((s) => !s.optional || find(s.target))));
    return () => cancelAnimationFrame(id);
  }, [open, steps]);

  const step = live[index];

  // Follow the target: scroll it into view, then track it while the page moves.
  useEffect(() => {
    if (!open || !step) return;
    let el = find(step.target);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 60 || r.bottom > window.innerHeight - 60) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    const measure = () => {
      if (!el || !el.isConnected) el = find(step.target);
      setBox(el ? boxOf(el) : null);
    };
    measure();
    const t = window.setInterval(measure, 120);
    window.addEventListener('resize', measure);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('resize', measure);
    };
  }, [open, step]);

  useLayoutEffect(() => {
    if (bubble.current) setBubbleH(bubble.current.offsetHeight);
  });

  const last = index >= live.length - 1;
  const go = useCallback(
    (d: 1 | -1) => {
      if (d === 1 && last) onClose();
      else setIndex((i) => Math.max(0, Math.min(live.length - 1, i + d)));
    },
    [last, live.length, onClose],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      // Right to left: the left arrow moves forward.
      else if (e.key === 'ArrowLeft') go(1);
      else if (e.key === 'ArrowRight') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, go, onClose]);

  if (!open || !step) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(340, vw - 28);
  let top: number;
  let pointer: 'up' | 'down' | null = null;
  if (!box) top = (vh - bubbleH) / 2;
  else if (vh - (box.top + box.height) >= bubbleH + GAP + 10) {
    top = box.top + box.height + GAP;
    pointer = 'up';
  } else if (box.top >= bubbleH + GAP + 10) {
    top = box.top - GAP - bubbleH;
    pointer = 'down';
  } else top = vh - bubbleH - 14; // the target fills the screen: sit over its bottom edge
  const centerX = box ? box.left + box.width / 2 : vw / 2;
  const left = Math.max(14, Math.min(vw - width - 14, centerX - width / 2));
  const arrowX = Math.max(18, Math.min(width - 18, centerX - left));

  return createPortal(
    <div className="tour" role="dialog" aria-modal="true" aria-label={step.title}>
      <button className="tour__scrim" aria-label="הבא" tabIndex={-1} onClick={() => go(1)} />
      {box ? (
        <span className="tour__spot" style={{ top: box.top, left: box.left, width: box.width, height: box.height }} />
      ) : (
        <span className="tour__dim" />
      )}
      <div ref={bubble} className="tour__bubble" style={{ top, left, width }} aria-live="polite">
        {pointer && <span className={`tour__arrow is-${pointer}`} style={{ left: arrowX }} />}
        {/* One card alone needs no counting, no dots and no second way out. */}
        {live.length > 1 && <div className="tour__head">
          <span className="tour__count">
            {index + 1}/{live.length}
          </span>
          <button className="tour__skip" onClick={onClose}>
            {last ? 'סגירה' : 'דילוג'}
          </button>
        </div>}
        <h2 className="tour__title">{step.title}</h2>
        <div className="tour__text">{typeof step.text === 'string' ? gx(step.text) : step.text}</div>
        {live.length > 1 && (
          <div className="tour__dots" aria-hidden="true">
            {live.map((_, i) => (
              <span key={i} className={i === index ? 'is-on' : i < index ? 'is-past' : ''} />
            ))}
          </div>
        )}
        <div className="tour__nav">
          {index > 0 && (
            <button className="tour__btn" onClick={() => go(-1)}>
              הקודם
            </button>
          )}
          {last && finish && (
            <button
              className="tour__btn"
              onClick={() => {
                onClose();
                finish.onClick();
              }}
            >
              {finish.label}
            </button>
          )}
          <button ref={next} className="tour__btn is-primary" onClick={() => go(1)}>
            {last ? start : 'הבא'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
