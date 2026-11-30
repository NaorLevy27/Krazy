import { useId, type CSSProperties } from 'react';

/*
 * Krazy's decorative vocabulary: checkerboard, hand-drawn hearts, sparkles, organic blobs,
 * ribbons and soft curves. Use sparingly: one or two per screen, never on every card.
 */

interface DecorProps {
  size?: number;
  color?: string;
  className?: string;
  style?: CSSProperties;
}

/** A slightly uneven heart, drawn with a rounded stroke so it reads hand-made. */
export function Heart({ size = 16, color = 'var(--dusty-rose)', className, style, filled = false }: DecorProps & { filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} style={style} aria-hidden="true">
      <path
        d="M12.2 20.2c-.3.1-.6 0-.9-.2C6.4 16.6 3.3 13.5 3.2 9.7c-.1-2.6 1.8-4.6 4.2-4.7 1.9 0 3.3 1 4.3 2.5.9-1.6 2.5-2.7 4.4-2.6 2.5.2 4.3 2.3 4.1 4.9-.3 3.9-3.6 6.9-8 10.4z"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={filled ? 0 : 1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Four-point sparkle. */
export function Sparkle({ size = 14, color = 'var(--dusty-rose)', className, style }: DecorProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} style={style} aria-hidden="true">
      <path d="M12 1.5c.6 5.2 2.9 8.1 10.5 10.5C14.9 14.4 12.6 17.3 12 22.5 11.4 17.3 9.1 14.4 1.5 12 9.1 9.6 11.4 6.7 12 1.5z" fill={color} />
    </svg>
  );
}

/** Soft organic shape, used behind featured content. */
export function Blob({ size = 200, color = 'var(--blush-100)', className, style, variant = 0 }: DecorProps & { variant?: 0 | 1 }) {
  const d =
    variant === 0
      ? 'M44.6-57.4C57.2-48.1 66.2-33.7 69.5-18.1 72.8-2.5 70.4 14.3 62.3 27.9 54.2 41.5 40.4 51.9 25 58.4 9.6 64.9-7.4 67.5-22.4 62.6-37.4 57.7-50.4 45.3-59.5 30.6-68.6 15.9-73.8-1.1-69.8-16.1-65.8-31.1-52.6-44.1-38.2-53.2-23.8-62.3-8.2-67.5 7.3-67.6 22.8-67.7 32-66.7 44.6-57.4Z'
      : 'M37.9-48.2C50.6-41.4 63.6-32.5 69.1-19.7 74.6-6.9 72.6 9.8 65 22.6 57.4 35.4 44.2 44.3 30.2 51.9 16.2 59.5 1.4 65.8-14.8 65.3-31 64.8-48.6 57.5-59.1 44.4-69.6 31.3-73 12.4-69.1-3.9-65.2-20.2-54-33.9-41.2-40.9-28.4-47.9-14.2-48.2-.4-47.7 13.4-47.2 25.2-55 37.9-48.2Z';
  return (
    <svg width={size} height={size} viewBox="-75 -75 150 150" className={className} style={style} aria-hidden="true">
      <path d={d} fill={color} />
    </svg>
  );
}

/** A small bow, for reward cards. */
export function Ribbon({ size = 40, color = 'var(--dusty-rose)', className, style }: DecorProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} style={style} aria-hidden="true">
      <g fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M24 22c-5-7-14-9.5-15.5-5.5S14 27 24 22z" fill="var(--blush-100)" />
        <path d="M24 22c5-7 14-9.5 15.5-5.5S34 27 24 22z" fill="var(--blush-100)" />
        <path d="M22.5 23.5L17 38l4-2 2.5 3.5" />
        <path d="M25.5 23.5L31 38l-4-2-2.5 3.5" />
      </g>
      <circle cx="24" cy="22.4" r="3" fill={color} />
    </svg>
  );
}

/** Soft hand-drawn curve, used as an underline or divider accent. */
export function Squiggle({ width = 64, color = 'var(--dusty-rose)', className, style }: { width?: number; color?: string; className?: string; style?: CSSProperties }) {
  return (
    <svg width={width} height={10} viewBox="0 0 64 10" className={className} style={style} aria-hidden="true" preserveAspectRatio="none">
      <path d="M2 6c6-5 10 3 16-1s10-3 14 1 10 3 14-1 10-3 16 1" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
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
          <stop offset="55%" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id={`mask-${id}`}>
          <rect width="100%" height="100%" fill={`url(#fade-${id})`} />
        </mask>
      </defs>
      <rect width="100%" height="100%" fill={`url(#chk-${id})`} mask={`url(#mask-${id})`} />
    </svg>
  );
}
