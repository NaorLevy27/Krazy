import {
  endsAllWords,
  type CrosswordMove,
  type CrosswordPuzzle,
  type CrosswordState,
  type Entry,
} from "@krazy/game-crossword";
import { displayLetter } from "@krazy/lexicon";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import type { GameViewProps } from "../../app/views";
import { GameTools, ToolButton } from "../shared/GameTools";
import "./crossword.css";

const KEYS: string[][] = [
  ["ק", "ר", "א", "ט", "ו", "פ", "back"],
  ["ש", "ד", "ג", "כ", "ע", "י", "ח", "ל"],
  ["ז", "ס", "ב", "ה", "נ", "מ", "צ", "ת"],
];

const DIR_LABEL = { across: "מאוזן", down: "מאונך" } as const;

export function CrosswordView({
  puzzle,
  state,
  onMove,
  disabled,
  solved,
  controls,
}: GameViewProps<CrosswordPuzzle, CrosswordState, CrosswordMove>) {
  const { rows, cols, entries } = puzzle;
  const [cursor, setCursor] = useState(() => ({
    cell: entries[0]!.cells[0]!,
    dir: entries[0]!.dir,
  }));

  const entryAt = useCallback(
    (cell: number, dir: Entry["dir"]) =>
      entries.find((e) => e.dir === dir && e.cells.includes(cell)),
    [entries],
  );
  const active =
    entryAt(cursor.cell, cursor.dir) ??
    entries.find((e) => e.cells.includes(cursor.cell))!;
  const clueAt = useMemo(
    () => new Map(puzzle.clueCells.map((c) => [c.cell, c.entries])),
    [puzzle.clueCells],
  );
  const wrong = useMemo(() => new Set(state.wrong), [state.wrong]);
  const revealed = useMemo(() => new Set(state.revealed), [state.revealed]);

  const tap = (cell: number) => {
    if (disabled || !puzzle.solution[cell]) return;
    if (cell === cursor.cell) {
      const other = cursor.dir === "across" ? "down" : "across";
      if (entryAt(cell, other)) setCursor({ cell, dir: other });
      return;
    }
    setCursor({
      cell,
      dir: entryAt(cell, cursor.dir)
        ? cursor.dir
        : cursor.dir === "across"
          ? "down"
          : "across",
    });
  };

  const goEntry = (step: number) => {
    const i = entries.indexOf(active);
    const next = entries[(i + step + entries.length) % entries.length]!;
    const empty = next.cells.find((c) => !state.letters[c]);
    setCursor({ cell: empty ?? next.cells[0]!, dir: next.dir });
  };

  const press = useCallback(
    (key: string) => {
      if (disabled) return;
      const k = active.cells.indexOf(cursor.cell);
      if (key === "back") {
        if (state.letters[cursor.cell] && !revealed.has(cursor.cell))
          onMove({ kind: "clear", cell: cursor.cell });
        else if (k > 0) {
          const prev = active.cells[k - 1]!;
          onMove({ kind: "clear", cell: prev });
          setCursor({ cell: prev, dir: active.dir });
        }
        return;
      }
      onMove({ kind: "type", cell: cursor.cell, letter: key });
      // Move on to the next open cell of the word; at its end, stay put.
      const nextOpen =
        active.cells.slice(k + 1).find((c) => !state.letters[c]) ??
        active.cells[k + 1];
      if (nextOpen !== undefined)
        setCursor({ cell: nextOpen, dir: active.dir });
    },
    [active, cursor.cell, disabled, onMove, revealed, state.letters],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Backspace") press("back");
      else if (/^[א-ת]$/.test(e.key)) press(e.key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  const inActive = new Set(active.cells);

  return (
    <div className="pz cw">
      <div className="cw__clue">
        <button
          className="cw__nav"
          onClick={() => goEntry(-1)}
          aria-label="ההגדרה הקודמת"
        >
          ‹
        </button>
        <p className="cw__text">
          <span className="cw__num">{DIR_LABEL[active.dir]}</span>
          {active.clue} <span className="cw__len">({active.cells.length})</span>
        </p>
        <button
          className="cw__nav"
          onClick={() => goEntry(1)}
          aria-label="ההגדרה הבאה"
        >
          ›
        </button>
      </div>

      <div className="pz__stage">
        <div
          className={`cw__grid ${solved ? "is-solved" : ""}`}
          style={
            {
              gridTemplateColumns: `repeat(${cols}, var(--u))`,
              gridTemplateRows: `repeat(${rows}, var(--u))`,
              "--cols": cols,
              "--rows": rows,
            } as CSSProperties
          }
          dir="rtl"
        >
          {puzzle.solution.map((ch, cell) => {
            if (!ch) {
              const here = clueAt.get(cell);
              if (!here) return <div key={cell} className="cw__block" />;
              return (
                <div
                  key={cell}
                  className={`cw__clues ${here.length > 1 ? "is-two" : ""}`}
                >
                  {here.map((i) => {
                    const e = entries[i]!;
                    return (
                      <button
                        key={i}
                        className={`cw__def is-${e.dir} ${e === active ? "is-on" : ""}`}
                        onClick={() =>
                          !disabled &&
                          setCursor({
                            cell:
                              e.cells.find((c) => !state.letters[c]) ??
                              e.cells[0]!,
                            dir: e.dir,
                          })
                        }
                      >
                        <span className="cw__def-text">{e.short}</span>
                        <span className="cw__arrow" aria-hidden="true">
                          {e.dir === "across" ? "◂" : "▾"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            }
            const letter = state.letters[cell];
            const cls = [
              "cw__cell",
              inActive.has(cell) ? "is-word" : "",
              cell === cursor.cell ? "is-cursor" : "",
              wrong.has(cell) ? "is-wrong" : "",
              revealed.has(cell) ? "is-revealed" : "",
            ].join(" ");
            return (
              <button
                key={cell}
                className={cls}
                onClick={() => tap(cell)}
                aria-label={`משבצת ${cell}`}
              >
                {letter
                  ? displayLetter(letter, endsAllWords(puzzle, cell))
                  : ""}
              </button>
            );
          })}
        </div>
      </div>

      {!solved && (
        <div className="cw__keys" dir="rtl">
          {KEYS.map((row, r) => (
            <div key={r} className="cw__row">
              {row.map((k) => (
                <button
                  key={k}
                  className={`cw__key ${k === "back" ? "is-wide" : ""}`}
                  onClick={() => press(k)}
                  aria-label={k === "back" ? "מחיקה" : k}
                >
                  {k === "back" ? "⌫" : k}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      <GameTools
        controls={{
          ...controls,
          hint: () => onMove({ kind: "reveal", cell: cursor.cell }),
        }}
      >
        <ToolButton
          label="בדיקה"
          onClick={() => onMove({ kind: "check" })}
          disabled={disabled}
        >
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </ToolButton>
      </GameTools>
    </div>
  );
}
