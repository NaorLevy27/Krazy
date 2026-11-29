import { useEffect, useRef, useState } from 'react';
import { sfx } from '../app/sound';
import { fitCanvas, useLoop } from './useLoop';
import type { ArcadeGameProps } from './types';

const COLS = 10;
const ROWS = 20;
const SHAPES: Record<string, number[][]> = {
  I: [[0, 1], [1, 1], [2, 1], [3, 1]],
  O: [[1, 0], [2, 0], [1, 1], [2, 1]],
  T: [[1, 0], [0, 1], [1, 1], [2, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
  J: [[0, 0], [0, 1], [1, 1], [2, 1]],
  L: [[2, 0], [0, 1], [1, 1], [2, 1]],
};
const COLORS: Record<string, string> = { I: '#8FAFCB', O: '#F0CF8E', T: '#B9A3D6', S: '#9DBE9A', Z: '#E9A3AE', J: '#7FA0C4', L: '#E6967A' };
/** Points per lines cleared at once: a tetris is worth the most. */
const LINE_POINTS = [0, 1, 3, 5, 8];

interface Piece { k: string; cells: number[][]; x: number; y: number }

const rotate = (cells: number[][], k: string) => {
  if (k === 'O') return cells;
  const size = k === 'I' ? 4 : 3;
  return cells.map(([x, y]) => [size - 1 - y!, x!]);
};

/** Tetris: clear rows; every ten rows the pieces fall faster. Points: 1, 3, 5 or 8 for 1–4 rows at once. */
export function Tetris({ onEnd }: ArcadeGameProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const g = useRef({
    board: Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null)),
    bag: [] as string[],
    piece: null as Piece | null,
    next: '' as string,
    fall: 0,
    lines: 0,
    score: 0,
    over: false,
    clearing: 0,
  });
  const end = useRef(onEnd);
  end.current = onEnd;

  const draw = () => {
    const st = g.current;
    if (!st.bag.length) st.bag = Object.keys(SHAPES).sort(() => Math.random() - 0.5);
    return st.bag.pop()!;
  };
  const fits = (cells: number[][], x: number, y: number) =>
    cells.every(([cx, cy]) => {
      const X = x + cx!, Y = y + cy!;
      return X >= 0 && X < COLS && Y < ROWS && (Y < 0 || !g.current.board[Y]![X]);
    });
  const spawn = () => {
    const st = g.current;
    const k = st.next || draw();
    st.next = draw();
    const p = { k, cells: SHAPES[k]!.map((c) => [...c]), x: 3, y: -1 };
    if (!fits(p.cells, p.x, p.y + 1)) {
      st.over = true;
      sfx.over();
      end.current(st.score);
      return;
    }
    st.piece = p;
  };
  const lock = () => {
    const st = g.current;
    const p = st.piece!;
    for (const [cx, cy] of p.cells) {
      const Y = p.y + cy!;
      if (Y < 0) {
        st.over = true;
        sfx.over();
        end.current(st.score);
        return;
      }
      st.board[Y]![p.x + cx!] = p.k;
    }
    const full = st.board.map((row, i) => (row.every(Boolean) ? i : -1)).filter((i) => i >= 0);
    if (full.length) {
      st.board = [...Array.from({ length: full.length }, () => Array<string | null>(COLS).fill(null)), ...st.board.filter((_, i) => !full.includes(i))];
      st.lines += full.length;
      st.score += LINE_POINTS[full.length]!;
      st.clearing = 0.25;
      setLines(st.lines);
      setScore(st.score);
      if (full.length >= 4) sfx.win();
      else sfx.coin();
    } else sfx.tap();
    st.piece = null;
    spawn();
  };
  const move = (dx: number, dy: number) => {
    const st = g.current;
    const p = st.piece;
    if (!p || st.over) return false;
    if (fits(p.cells, p.x + dx, p.y + dy)) {
      p.x += dx;
      p.y += dy;
      return true;
    }
    if (dy > 0) lock();
    return false;
  };
  const turn = () => {
    const p = g.current.piece;
    if (!p || g.current.over) return;
    const r = rotate(p.cells, p.k);
    // A small wall kick: try in place, then one to each side.
    for (const dx of [0, -1, 1, -2, 2]) if (fits(r, p.x + dx, p.y)) return void ((p.cells = r), (p.x += dx));
  };
  const drop = () => {
    while (move(0, 1));
  };

  useEffect(() => {
    spawn();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') move(-1, 0);
      else if (e.key === 'ArrowRight') move(1, 0);
      else if (e.key === 'ArrowUp') turn();
      else if (e.key === 'ArrowDown') move(0, 1);
      else if (e.key === ' ') drop();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLoop((dt) => {
    const c = canvas.current;
    if (!c) return;
    const st = g.current;
    if (!st.over) {
      const speed = Math.max(0.09, 0.75 - Math.floor(st.lines / 10) * 0.07);
      st.fall += dt;
      if (st.fall >= speed) {
        st.fall = 0;
        move(0, 1);
      }
    }
    st.clearing = Math.max(0, st.clearing - dt);
    const { w, h, g: x } = fitCanvas(c);
    const cell = Math.floor(Math.min(w / COLS, h / ROWS));
    const ox = (w - cell * COLS) / 2, oy = (h - cell * ROWS) / 2;
    x.clearRect(0, 0, w, h);
    x.fillStyle = st.clearing ? '#4E3A36' : '#3B2A25';
    x.fillRect(ox, oy, cell * COLS, cell * ROWS);
    x.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let i = 1; i < COLS; i++) x.strokeRect(ox + i * cell, oy, 0, cell * ROWS);
    const block = (cx: number, cy: number, color: string, alpha = 1) => {
      x.globalAlpha = alpha;
      x.fillStyle = color;
      x.beginPath();
      x.roundRect(ox + cx * cell + 1, oy + cy * cell + 1, cell - 2, cell - 2, 3);
      x.fill();
      x.fillStyle = 'rgba(255,255,255,0.25)';
      x.fillRect(ox + cx * cell + 3, oy + cy * cell + 3, cell - 6, 3);
      x.globalAlpha = 1;
    };
    st.board.forEach((row, y) => row.forEach((k, cx) => k && block(cx, y, COLORS[k]!)));
    const p = st.piece;
    if (p) {
      // The ghost: where it would land.
      let gy = p.y;
      while (fits(p.cells, p.x, gy + 1)) gy++;
      p.cells.forEach(([cx, cy]) => gy + cy! >= 0 && block(p.x + cx!, gy + cy!, COLORS[p.k]!, 0.22));
      p.cells.forEach(([cx, cy]) => p.y + cy! >= 0 && block(p.x + cx!, p.y + cy!, COLORS[p.k]!));
    }
  }, true);

  // Swipes on the board: sideways moves, down drops, a tap turns.
  const touch = useRef<{ x: number; y: number; t: number } | null>(null);
  const down = (e: React.PointerEvent) => (touch.current = { x: e.clientX, y: e.clientY, t: performance.now() });
  const up = (e: React.PointerEvent) => {
    const t = touch.current;
    touch.current = null;
    if (!t) return;
    const dx = e.clientX - t.x, dy = e.clientY - t.y;
    if (Math.abs(dx) < 14 && Math.abs(dy) < 14) return turn();
    if (Math.abs(dx) > Math.abs(dy)) {
      const steps = Math.max(1, Math.round(Math.abs(dx) / 28));
      for (let i = 0; i < steps; i++) move(Math.sign(dx), 0);
    } else if (dy > 40) drop();
  };

  return (
    <div className="ag">
      <div className="ag__hud">
        <b>{score}</b>
        <span>
          {lines} שורות · הבא: <span style={{ color: COLORS[g.current.next] }}>■</span>
        </span>
      </div>
      <canvas ref={canvas} className="ag__canvas is-tall" onPointerDown={down} onPointerUp={up} />
      <div className="tetris__pad" dir="ltr">
        <button onPointerDown={() => move(-1, 0)} aria-label="שמאלה">◀</button>
        <button onPointerDown={() => turn()} aria-label="לסובב">⟳</button>
        <button onPointerDown={() => move(1, 0)} aria-label="ימינה">▶</button>
        <button onPointerDown={() => move(0, 1)} aria-label="למטה">▼</button>
        <button onPointerDown={() => drop()} aria-label="להפיל">⤓</button>
      </div>
    </div>
  );
}
