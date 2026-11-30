/*
 * The Krazy wordmark in pixels: the name in the app's own pixel font, outlined and dropped
 * like a game title, with a little pixel crown over it.
 */
const CROWN = ['#.....#.....#', '##...###...##', '#############', '#############', '#.#.#.#.#.#.#'];

export function PixelLogo({ className }: { className?: string }) {
  return (
    <span className={`plogo ${className ?? ''}`} role="img" aria-label="Krazy">
      <svg className="plogo__crown" viewBox="0 0 13 5" shapeRendering="crispEdges" aria-hidden="true">
        {CROWN.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} fill={y === 4 ? '#c97f89' : '#e8c35a'} /> : null)))}
      </svg>
      <span className="plogo__word" aria-hidden="true">
        Krazy
      </span>
    </span>
  );
}
