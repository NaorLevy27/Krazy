import { useId, type CSSProperties } from 'react';

/*
 * Krazy's decorative vocabulary, in pixels: checkerboard, hearts, sparkles, stepped blobs,
 * a bow and a stepped wave. Use sparingly: one or two per screen, never on every card.
 */

interface DecorProps {
  size?: number;
  color?: string;
  className?: string;
  style?: CSSProperties;
}

/* Pixel art: each shape is a small grid, drawn crisp in its colour. */
const grid = (art: string) => {
  const rows = art.trim().split('\n').map((r) => r.trim());
  let d = '';
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] !== '#') { x++; continue; }
      const s = x;
      while (x < row.length && row[x] === '#') x++;
      d += `M${s} ${y}h${x - s}v1h${s - x}z`;
    }
  });
  return { d, w: rows[0]!.length, h: rows.length };
};

const HEART_FULL = grid(`
.##...##.
####.####
#########
#########
.#######.
..#####..
...###...
....#....`);

const HEART_LINE = grid(`
.##...##.
#..#.#..#
#...#...#
#.......#
.#.....#.
..#...#..
...#.#...
....#....`);

/** A pixel heart. */
export function Heart({ size = 16, color = 'var(--dusty-rose)', className, style, filled = false }: DecorProps & { filled?: boolean }) {
  const g = filled ? HEART_FULL : HEART_LINE;
  return (
    <svg width={size} height={size} viewBox={`0 -0.5 ${g.w} ${g.w}`} className={className} style={style} shapeRendering="crispEdges" aria-hidden="true">
      <path d={g.d} fill={color} />
    </svg>
  );
}

const SPARKLE = grid(`
...#...
...#...
..###..
#######
..###..
...#...
...#...`);

/** A four-point pixel sparkle. */
export function Sparkle({ size = 14, color = 'var(--dusty-rose)', className, style }: DecorProps) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${SPARKLE.w} ${SPARKLE.h}`} className={className} style={style} shapeRendering="crispEdges" aria-hidden="true">
      <path d={SPARKLE.d} fill={color} />
    </svg>
  );
}

const BLOBS = [
  grid(`
....########....
..############..
.##############.
################
################
################
################
.##############.
..############..
....########....`),
  grid(`
.....#######....
...###########..
.##############.
###############.
################
################
.###############
.##############.
...##########...
.....######.....`),
];

/** A soft, stepped pixel shape, used behind featured content. */
export function Blob({ size = 200, color = 'var(--blush-100)', className, style, variant = 0 }: DecorProps & { variant?: 0 | 1 }) {
  const g = BLOBS[variant]!;
  return (
    <svg width={size} height={size} viewBox={`0 -3 ${g.w} ${g.w}`} className={className} style={style} shapeRendering="crispEdges" aria-hidden="true">
      <path d={g.d} fill={color} />
    </svg>
  );
}

const BOW = grid(`
.##.......##.
#..##...##..#
#....#.#....#
#.....#.....#
#....###....#
.####.#.####.
.....#.#.....
....#...#....
...#.....#...
...##...##...`);

/** A small pixel bow, for reward cards. */
export function Ribbon({ size = 40, color = 'var(--dusty-rose)', className, style }: DecorProps) {
  return (
    <svg width={size} height={size} viewBox={`0 -1.5 ${BOW.w} ${BOW.w}`} className={className} style={style} shapeRendering="crispEdges" aria-hidden="true">
      <path d={BOW.d} fill={color} />
    </svg>
  );
}

/** A stepped pixel wave, used as an underline or divider accent. */
export function Squiggle({ width = 64, color = 'var(--dusty-rose)', className, style }: { width?: number; color?: string; className?: string; style?: CSSProperties }) {
  const cols = 32;
  let d = '';
  for (let x = 0; x < cols; x++) {
    const y = [2, 1, 1, 2, 3, 4, 4, 3][x % 8]!;
    d += `M${x} ${y}h1v1h-1z`;
  }
  return (
    <svg width={width} height={10} viewBox={`0 0 ${cols} 6`} className={className} style={style} aria-hidden="true" preserveAspectRatio="none" shapeRendering="crispEdges">
      <path d={d} fill={color} />
    </svg>
  );
}

/**
 * Checkerboard patch that fades out toward one corner. `corner` is where the solid part sits.
 */
export function DecorativePattern({
  width = 160,
  height = 120,
  cell = 14,
  color = 'var(--blush)',
  corner = 'top-left',
  className,
  style,
}: {
  width?: number;
  height?: number;
  cell?: number;
  color?: string;
  corner?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  className?: string;
  style?: CSSProperties;
}) {
  const id = useId().replace(/:/g, '');
  const [vy, vx] = corner.split('-') as ['top' | 'bottom', 'left' | 'right'];
  const cx = vx === 'left' ? '0%' : '100%';
  const cy = vy === 'top' ? '0%' : '100%';
  return (
    <svg width={width} height={height} className={className} style={style} aria-hidden="true">
      <defs>
        <pattern id={`chk-${id}`} width={cell * 2} height={cell * 2} patternUnits="userSpaceOnUse">
          <rect width={cell} height={cell} fill={color} />
          <rect x={cell} y={cell} width={cell} height={cell} fill={color} />
        </pattern>
        <radialGradient id={`fade-${id}`} cx={cx} cy={cy} r="100%">
          <stop offset="0%" stopColor="#fff" stopOpacity="1" />
          <stop offset="33%" stopColor="#fff" stopOpacity="1" />
          <stop offset="33%" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="66%" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="66%" stopColor="#fff" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0.25" />
        </radialGradient>
        <mask id={`mask-${id}`}>
          <rect width="100%" height="100%" fill={`url(#fade-${id})`} />
        </mask>
      </defs>
      <rect width="100%" height="100%" fill={`url(#chk-${id})`} mask={`url(#mask-${id})`} />
    </svg>
  );
}
