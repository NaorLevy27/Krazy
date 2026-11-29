import type { MachineId } from '@krazy/economy';

/** A little arcade cabinet, its screen showing what the machine is. */
export function MachineArt({ id, color }: { id: MachineId; color: string }) {
  return (
    <svg viewBox="0 0 120 110" aria-hidden="true">
      <rect x={14} y={4} width={92} height={18} rx={6} fill={color} />
      <rect x={20} y={8} width={80} height={10} rx={4} fill="#FFFFFF" opacity={0.35} />
      <rect x={10} y={22} width={100} height={66} rx={10} fill="#4B3631" />
      <rect x={18} y={28} width={84} height={54} rx={6} fill="#1F1613" />
      <g transform="translate(60 55)">{SCREENS[id](color)}</g>
      <rect x={14} y={88} width={92} height={18} rx={5} fill="#3B2A25" />
      <circle cx={42} cy={97} r={5} fill={color} />
      <circle cx={60} cy={97} r={5} fill="#F0CF8E" />
      <circle cx={78} cy={97} r={5} fill="#E9A3AE" />
    </svg>
  );
}

const SCREENS: Record<MachineId, (c: string) => JSX.Element> = {
  whack: () => (
    <g>
      <ellipse cx={0} cy={14} rx={26} ry={6} fill="#3B2A25" />
      <ellipse cx={0} cy={2} rx={13} ry={13} fill="#B98F7A" />
      <circle cx={-5} cy={-1} r={1.8} fill="#1F1613" />
      <circle cx={5} cy={-1} r={1.8} fill="#1F1613" />
      <ellipse cx={0} cy={4} rx={3} ry={2} fill="#E9A3AE" />
      <rect x={14} y={-22} width={7} height={22} rx={2} fill="#E6967A" transform="rotate(30 14 -22)" />
    </g>
  ),
  hoops: (c) => (
    <g>
      <rect x={-18} y={-22} width={36} height={22} rx={2} fill="none" stroke="#FFFFFF" strokeWidth={2} />
      <path d="M-11 -4h22l-4 14h-14z" fill="none" stroke="#FFFFFF" strokeWidth={1.6} />
      <line x1={-12} y1={-4} x2={12} y2={-4} stroke={c} strokeWidth={3} />
      <circle cx={-8} cy={16} r={7} fill="#E6967A" />
    </g>
  ),
  claw: () => (
    <g>
      <line x1={0} y1={-26} x2={0} y2={-6} stroke="#D8C9C3" strokeWidth={2} />
      <path d="M-8 -6l-4 8M8 -6l4 8M0 -6v9" stroke="#D8C9C3" strokeWidth={2.4} strokeLinecap="round" />
      <text x={-16} y={22} fontSize={14}>🧸</text>
      <text x={2} y={22} fontSize={14}>🐰</text>
    </g>
  ),
  reaction: () => (
    <g>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <circle key={i} cx={Math.cos(a) * 19} cy={Math.sin(a) * 19} r={3.2} fill={i === 2 ? '#FFE9A8' : '#6B5450'} />;
      })}
      <circle cx={0} cy={-19} r={5.5} fill="none" stroke="#F0CF8E" strokeWidth={1.6} />
    </g>
  ),
  tetris: () => (
    <g>
      {[
        [-18, 12, '#8FAFCB'], [-9, 12, '#8FAFCB'], [0, 12, '#9DBE9A'], [9, 12, '#9DBE9A'],
        [-18, 3, '#F0CF8E'], [9, 3, '#E9A3AE'], [0, -14, '#B9A3D6'], [-9, -14, '#B9A3D6'], [-9, -5, '#B9A3D6'],
      ].map(([x, y, c], i) => (
        <rect key={i} x={x as number} y={y as number} width={8} height={8} rx={1.5} fill={c as string} />
      ))}
    </g>
  ),
  pusher: () => (
    <g>
      <rect x={-24} y={-22} width={48} height={12} rx={2} fill="#7FA0C4" />
      {[[-14, 0], [0, -2], [14, 1], [-7, 12], [8, 13], [20, 14], [-20, 14]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={6} fill={i === 1 ? '#E8B74E' : '#C9C3BE'} stroke="#8E8782" strokeWidth={1} />
      ))}
    </g>
  ),
  pinball: (c) => (
    <g>
      <circle cx={-10} cy={-12} r={6} fill={c} />
      <circle cx={10} cy={-14} r={6} fill="#E9A3AE" />
      <circle cx={0} cy={-2} r={5} fill="#F0CF8E" />
      <path d="M-20 18l12 -4M20 18l-12 -4" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" />
      <circle cx={6} cy={8} r={3} fill="#FFFFFF" />
    </g>
  ),
  hockey: (c) => (
    <g>
      <rect x={-22} y={-22} width={44} height={44} rx={5} fill="#DCE8EF" />
      <line x1={-22} y1={0} x2={22} y2={0} stroke={c} strokeWidth={1.5} />
      <circle cx={0} cy={-12} r={5} fill="#7FA0C4" />
      <circle cx={6} cy={12} r={5} fill="#E6967A" />
      <circle cx={-4} cy={3} r={3} fill="#3B2A25" />
    </g>
  ),
};
