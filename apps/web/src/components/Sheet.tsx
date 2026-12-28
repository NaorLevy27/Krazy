import { useEffect, useRef, type ReactNode } from 'react';
import { useDialogFocus } from './useDialogFocus';

interface SheetProps {
  open: boolean;
  onClose?: () => void;
  children: ReactNode;
  label: string;
}

/** Bottom sheet that slides up over the screen; tall content scrolls inside it, the top always in reach. */
export function Sheet({ open, onClose, children, label }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null);
  useDialogFocus(panel, open);
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div className={`sheet ${open ? 'is-open' : ''}`} aria-hidden={!open}>
      <div className="sheet__scrim" onClick={onClose} />
      <div ref={panel} className="sheet__panel" role="dialog" aria-modal="true" aria-label={label}>
        <div className="sheet__grip" />
        {onClose && (
          <button className="sheet__close" onClick={onClose} aria-label="סגירה">
            ✕
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
