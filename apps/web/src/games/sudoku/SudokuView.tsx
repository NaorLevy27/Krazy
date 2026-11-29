import {
  boxOf,
  colOf,
  conflicts,
  digitCounts,
  rowOf,
  type SudokuMove,
  type SudokuPuzzle,
  type SudokuState,
} from "@krazy/game-sudoku";
import { IconBulb, IconEraser, IconPencil, IconUndo } from "@krazy/ui";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import type { GameViewProps } from "../../app/views";
import "./sudoku.css";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function SudokuView({
  puzzle,
  state,
  onMove,
  disabled,
  solved,
  controls,
}: GameViewProps<SudokuPuzzle, SudokuState, SudokuMove>) {
  const [selected, setSelected] = useState<number>(() =>
    Math.max(
      0,
      puzzle.givens.findIndex((g) => g === 0),
    ),
  );
  const [notesMode, setNotesMode] = useState(false);

  const clash = useMemo(() => conflicts(state), [state]);
  const counts = useMemo(() => digitCounts(puzzle, state), [puzzle, state]);
  const focusDigit = state.values[selected] ?? 0;

  const input = useCallback(
    (digit: number) => {
      if (disabled) return;
      onMove(
        notesMode
          ? { kind: "note", cell: selected, digit }
          : { kind: "set", cell: selected, digit },
      );
    },
    [disabled, notesMode, onMove, selected],
  );

  const erase = useCallback(
    () => !disabled && onMove({ kind: "erase", cell: selected }),
    [disabled, onMove, selected],
  );

  // Keyboard for desktop testing; the phone uses the pad.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= "1" && e.key <= "9") input(Number(e.key));
      else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0")
        erase();
      else if (e.key === "n") setNotesMode((v) => !v);
      else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const r = rowOf(selected),
          c = colOf(selected);
        const next =
          e.key === "ArrowUp"
            ? [(r + 8) % 9, c]
            : e.key === "ArrowDown"
              ? [(r + 1) % 9, c]
              : e.key === "ArrowLeft"
                ? [r, (c + 8) % 9]
                : [r, (c + 1) % 9];
        setSelected(next[0]! * 9 + next[1]!);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [input, erase, selected]);

  return (
    <div className="sdk">
      <div className="sdk-zoom">
        <div
          className={`sdk-board ${solved ? "is-solved" : ""}`}
          dir="ltr"
          role="grid"
          aria-label="לוח סודוקו"
        >
          {state.values.map((value, cell) => {
            const r = rowOf(cell),
              c = colOf(cell);
            const given = puzzle.givens[cell] !== 0;
            const wrong =
              value !== 0 &&
              !given &&
              (value !== puzzle.solution[cell] || clash.has(cell));
            const isSel = cell === selected;
            const peer =
              !isSel &&
              (rowOf(selected) === r ||
                colOf(selected) === c ||
                boxOf(selected) === boxOf(cell));
            const same = !isSel && focusDigit !== 0 && value === focusDigit;
            const cls = [
              "sdk-cell",
              given ? "is-given" : value ? "is-user" : "",
              wrong ? "is-wrong" : "",
              isSel ? "is-selected" : "",
              peer ? "is-peer" : "",
              same ? "is-same" : "",
              c === 2 || c === 5 ? "edge-r" : "",
              r === 2 || r === 5 ? "edge-b" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={cell}
                className={cls}
                style={{ "--wave": `${(r + c) * 28}ms` } as CSSProperties}
                onClick={() => setSelected(cell)}
                role="gridcell"
                aria-label={`שורה ${r + 1} טור ${c + 1}${value ? ` ספרה ${value}` : ""}`}
              >
                {value !== 0 ? (
                  <span className="sdk-digit">{value}</span>
                ) : (
                  state.notes[cell] !== 0 && (
                    <span className="sdk-notes">
                      {DIGITS.map((d) => (
                        <span
                          key={d}
                          className={focusDigit === d ? "is-focus" : ""}
                        >
                          {state.notes[cell]! & (1 << d) ? d : ""}
                        </span>
                      ))}
                    </span>
                  )
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="sdk-tools">
        <Tool
          label="ביטול"
          onClick={controls.undo}
          disabled={!controls.canUndo}
        >
          <IconUndo />
        </Tool>
        <Tool label="מחיקה" onClick={erase} disabled={disabled}>
          <IconEraser />
        </Tool>
        <Tool
          label="הערות"
          onClick={() => setNotesMode((v) => !v)}
          active={notesMode}
          disabled={disabled}
        >
          <IconPencil />
          <span className="sdk-tool__flag">{notesMode ? "פעיל" : "כבוי"}</span>
        </Tool>
        <Tool label="רמז" onClick={controls.hint} disabled={!controls.canHint}>
          <IconBulb />
        </Tool>
      </div>

      <div className="sdk-pad" dir="ltr">
        {DIGITS.map((d) => {
          const left = 9 - (counts[d] ?? 0);
          return (
            <button
              key={d}
              className={`sdk-key ${left === 0 ? "is-done" : ""} ${notesMode ? "is-notes" : ""}`}
              onClick={() => input(d)}
              disabled={disabled || left === 0}
              aria-label={`ספרה ${d}`}
            >
              <span className="sdk-key__digit">{d}</span>
              <span className="sdk-key__left">{left}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface ToolProps {
  label: string;
  onClick(): void;
  disabled?: boolean;
  active?: boolean;
  children: React.ReactNode;
}

function Tool({ label, onClick, disabled, active, children }: ToolProps) {
  return (
    <button
      className={`sdk-tool ${active ? "is-active" : ""}`}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
    >
      <span className="sdk-tool__icon">{children}</span>
      <span className="sdk-tool__label">{label}</span>
    </button>
  );
}
