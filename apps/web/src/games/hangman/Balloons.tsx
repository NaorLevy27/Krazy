const COLORS = ['#ff5ca8', '#ffd23f', '#5ce1e6', '#ff8a3d', '#8f7bff', '#5fd38d', '#ff6b6b', '#7ab8ff'];
/** Where each balloon floats, from the middle out. */
const SPOTS: readonly (readonly [number, number])[] = [[0, -58], [-17, -52], [17, -52], [-32, -42], [32, -42], [-9, -40], [10, -38], [-22, -30]];

/** The man on his balloons: `left` of them still hold. With none, he sits in the pond. */
export function Balloons({ left, all, happy = false }: { left: number; all: number; happy?: boolean }) {
  const drop = left ? (1 - left / all) * 34 : 52;
  return (
    <svg className="hg__art" viewBox="-70 -74 140 148" role="img" aria-label={left ? `נשארו ${left} בלונים מתוך ${all}` : 'הבלונים נגמרו, והאיש בבריכה'}>
      <g className="hg__man" style={{ transform: `translateY(${drop}px)` }}>
        {Array.from({ length: Math.min(all, SPOTS.length) }, (_, i) => {
          const [x, y] = SPOTS[i]!;
          return (
            <g key={i} className={`hg__balloon ${i < left ? '' : 'is-gone'}`}>
              <path d={`M${x} ${y + 9}L0 -8`} stroke="#fff8" strokeWidth="1" />
              <ellipse cx={x} cy={y} rx="8.5" ry="10" fill={COLORS[i]} />
              <ellipse cx={x - 3} cy={y - 4} rx="2" ry="3" fill="#fff9" />
            </g>
          );
        })}
        <g shapeRendering="crispEdges">
          {/* arms up to the strings, a round face, a striped shirt */}
          <path d="M-7 10V-4h3v11M7 10V-4H4v11" fill="#ffd0a6" />
          <rect x="-6" y="-7" width="12" height="11" fill="#ffd0a6" />
          <rect x="-6" y="-9" width="12" height="4" fill="#5b3a29" />
          <rect x="-3.5" y="-2.5" width="2" height="2.5" fill="#1c124d" />
          <rect x="1.5" y="-2.5" width="2" height="2.5" fill="#1c124d" />
          <rect x={happy ? -3 : -1.5} y="1.5" width={happy ? 6 : 3} height="1.5" fill="#c2412d" />
          <rect x="-7" y="4" width="14" height="12" fill="#d1268b" />
          <rect x="-7" y="8" width="14" height="3" fill="#fff" />
          <rect x="-6" y="16" width="5" height="9" fill="#3a5bd0" />
          <rect x="1" y="16" width="5" height="9" fill="#3a5bd0" />
        </g>
      </g>
      <ellipse cx="0" cy="66" rx="52" ry="8" fill="#2f7fd1" />
      <ellipse cx="-8" cy="64" rx="26" ry="2.4" fill="#7cc4ff" opacity=".7" />
      <text x="40" y="66" fontSize="13">🦆</text>
    </svg>
  );
}
