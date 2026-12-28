import { dotAt, flow, isConnected, type FlowMove, type FlowPuzzle, type FlowState } from '@krazy/game-flow';
import { useRef, useState } from 'react';
import type { GameViewProps } from '../../app/views';
import { COLOR_MARKS, COLOR_NAMES, GAME_COLORS, GameTools } from '../shared/GameTools';
import { usePointerCells } from '../shared/usePointerCells';
import './flow.css';

export function FlowView({ puzzle, state, onMove, disabled, solved, controls }: GameViewProps<FlowPuzzle, FlowState, FlowMove>) {
  const { rows, cols } = puzzle;
  // While dragging, the pipe lives here; it is committed as one move on release.
  const [draft, setDraft] = useState<{ color: number; cells: number[] } | null>(null);
  const draftRef = useRef(draft);
  /** A pipe already joined is only cleared by a second tap on its dot, never by one stray touch. */
  const armed = useRef<{ color: number; at: number } | null>(null);
  const [tip, setTip] = useState('');
  draftRef.current = draft;

  const shown = draft ? flow.applyMove(puzzle, state, { kind: 'draw', color: draft.color, cells: draft.cells }) : state;

  const pointer = usePointerCells({
    onStart(cell) {
      if (disabled) return;
      const dot = dotAt(puzzle, cell);
      if (dot >= 0) {
        setDraft({ color: dot, cells: [cell] });
        return;
      }
      // Grabbing a pipe in the middle continues it from there.
      const owner = state.paths.findIndex((p) => p.includes(cell));
      if (owner >= 0) {
        const path = state.paths[owner]!;
        setDraft({ color: owner, cells: path.slice(0, path.indexOf(cell) + 1) });
      }
    },
    onEnter(cell) {
      const d = draftRef.current;
      if (!d) return;
      const back = d.cells.indexOf(cell);
      setDraft(back >= 0 ? { ...d, cells: d.cells.slice(0, back + 1) } : { ...d, cells: [...d.cells, cell] });
    },
    onEnd() {
      const d = draftRef.current;
      setDraft(null);
      if (!d) return;
      if (d.cells.length <= 1) {
        const joined = isConnected(puzzle, state.paths[d.color]!, d.color);
        const twice = armed.current?.color === d.color && Date.now() - armed.current.at < 1500;
        if (joined && !twice) {
          armed.current = { color: d.color, at: Date.now() };
          setTip('עוד נגיעה תמחק את הצינור');
          window.setTimeout(() => setTip(''), 1500);
          return;
        }
        setTip('');
        onMove({ kind: 'clear', color: d.color });
      }
      else onMove({ kind: 'draw', color: d.color, cells: d.cells });
    },
  });

  const center = (i: number) => `${(i % cols) + 0.5},${Math.floor(i / cols) + 0.5}`;
  const owner = new Map<number, number>();
  shown.paths.forEach((p, k) => p.forEach((c) => owner.set(c, k)));
  const full = shown.paths.reduce((n, pt) => n + pt.length, 0);
  const cells = rows * cols;
  const done = puzzle.ends.filter((_, k) => isConnected(puzzle, shown.paths[k]!, k)).length;

  return (
    <div className="pz">
      <p className="pz__rule">
        {tip || (done === puzzle.ends.length && full < cells ? `הכול מחובר! נשארו ${cells - full} משבצות ריקות למלא` : `${done} מתוך ${puzzle.ends.length} צבעים · ${full} מתוך ${cells} משבצות`)}
      </p>
      <div className="pz__stage">
        <div className={`pz__board fl ${solved ? 'is-solved' : ''}`} dir="ltr" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }} role="grid" aria-label="לוח. חיצים מזיזים, רווח מתחיל ומסיים קו" {...pointer}>
          {Array.from({ length: rows * cols }, (_, i) => {
            const k = owner.get(i);
            return (
              <div
                key={i}
                data-cell={i}
                role="gridcell"
                aria-label={`שורה ${Math.floor(i / cols) + 1}, טור ${(i % cols) + 1}: ${dotAt(puzzle, i) >= 0 ? `נקודה בצבע ${COLOR_NAMES[dotAt(puzzle, i)]}` : k === undefined ? 'ריק' : `קו בצבע ${COLOR_NAMES[k]}`}`}
                className={`pz__cell fl__cell ${k === undefined && done === puzzle.ends.length ? 'is-missing' : ''}`}
                style={k !== undefined ? { background: `${GAME_COLORS[k % GAME_COLORS.length]}2E` } : undefined}
              />
            );
          })}
          <svg className="fl__svg" viewBox={`0 0 ${cols} ${rows}`} aria-hidden="true">
            {shown.paths.map((p, k) =>
              p.length > 1 ? (
                <polyline
                  key={k}
                  points={p.map(center).join(' ')}
                  fill="none"
                  stroke={GAME_COLORS[k % GAME_COLORS.length]}
                  strokeWidth={0.34}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null,
            )}
            {puzzle.ends.map(([a, b], k) =>
              [a, b].map((c) => (
                <g key={`${k}-${c}`}>
                <circle
                  cx={(c % cols) + 0.5}
                  cy={Math.floor(c / cols) + 0.5}
                  r={0.32}
                  fill={GAME_COLORS[k % GAME_COLORS.length]}
                  stroke="#fff"
                  strokeWidth={0.06}
                />
                <text x={(c % cols) + 0.5} y={Math.floor(c / cols) + 0.62} textAnchor="middle" fontSize={0.34} fill="#fff">
                  {COLOR_MARKS[k]}
                </text>
                </g>
              )),
            )}
          </svg>
        </div>
      </div>
      <GameTools controls={controls} />
    </div>
  );
}
