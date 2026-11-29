import { IconBulb, IconUndo } from '@krazy/ui';
import type { ReactNode } from 'react';
import type { GameControls } from '../../app/views';
import './puzzles.css';

/** The shared tools row: undo and hint, plus any game-specific buttons. */
export function GameTools({ controls, children }: { controls: GameControls; children?: ReactNode }) {
  return (
    <div className="gt">
      <button className="gt__btn" onClick={controls.undo} disabled={!controls.canUndo}>
        <span className="gt__icon"><IconUndo /></span>
        <span className="gt__label">ביטול</span>
      </button>
      {children}
      <button className="gt__btn" onClick={controls.hint} disabled={!controls.canHint}>
        <span className="gt__icon"><IconBulb /></span>
        <span className="gt__label">רמז</span>
      </button>
    </div>
  );
}

export function ToolButton({
  label,
  onClick,
  disabled,
  active,
  children,
}: {
  label: string;
  onClick(): void;
  disabled?: boolean;
  /** For toggles: shown pressed while on. */
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button className={`gt__btn ${active ? 'is-active' : ''}`} onClick={onClick} disabled={disabled} aria-pressed={active} data-tool={label}>
      <span className="gt__icon">{children}</span>
      <span className="gt__label">{label}</span>
    </button>
  );
}

/** Pastel-but-distinct colours for games that need many hues. Kept warm to sit with the palette. */
export const GAME_COLORS = ['#D98C99', '#8FB3A0', '#E8B86B', '#8FAFCB', '#B39CD0', '#E6967A', '#76564E', '#7FC4C0', '#C9A48F'];
