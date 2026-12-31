import { IconBulb, IconUndo } from '@krazy/ui';
import type { ReactNode } from 'react';
import type { GameControls } from '../../app/views';
import './puzzles.css';

/** The shared tools row: undo and hint, plus any game-specific buttons. */
export function GameTools({ controls, children, undo = true }: { controls: GameControls; children?: ReactNode; /** False where a move can't be taken back: no dead button. */ undo?: boolean }) {
  return (
    <div className="gt">
      {undo && (
        <button className="gt__btn" onClick={controls.undo} disabled={!controls.canUndo}>
          <span className="gt__icon"><IconUndo /></span>
          <span className="gt__label">ביטול</span>
        </button>
      )}
      {children}
      <button className="gt__btn" data-point onClick={controls.hint} disabled={!controls.canHint}>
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
export const GAME_COLORS = ['#D9758B', '#5F9470', '#EDBE5E', '#6E9FD2', '#9A7CC6', '#E5874F', '#6B4A43', '#5DBDB4', '#D8BDA6', '#3F5878'];

/** A mark per colour, so no two are told apart by hue alone. */
export const COLOR_MARKS = ['♥', '▲', '★', '◆', '●', '■', '✚', '☾', '⬢', '✦'];
export const COLOR_NAMES = ['ורוד', 'ירוק', 'צהוב', 'כחול', 'סגול', 'כתום', 'חום', 'טורקיז', 'בז׳', 'כחול כהה'];
