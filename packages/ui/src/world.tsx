import type { ReactNode } from 'react';

/*
 * The world of Krazy: buildings and props drawn in the brand palette with a soft chocolate
 * outline. Every piece is drawn around its own origin (bottom-center on the ground line), so
 * a scene only has to translate it into place.
 */

const INK = '#76564E';
/** The rose family follows the colour set in use (see app.css), rose by default. */
const BLUSH = 'var(--city-blush, #E9BFC2)';
const ROSE = 'var(--city-rose, #D99DA5)';
const ROSE_INK = 'var(--city-rose-ink, #B86E7B)';
const B100 = '#F6DFE0';
const B50 = '#FBEEEE';
const BEIGE = '#EFE3DD';
const WHITE = '#FFFFFF';
const CREAM = '#FFF8F1';
const SAGE = '#C5D6BF';
const SAGE_D = '#9DB89A';
const SEA = '#CFE0E2';
const SEA_D = '#A9C7CC';
const WOOD = '#C9A48F';
const GOLD = '#F0CF8E';

const stroke = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };


interface ArtProps {
  lit?: boolean;
}

function Win({ x, y, w = 11, h = 12, lit, round }: { x: number; y: number; w?: number; h?: number; lit?: boolean; round?: boolean }) {
  return (
    <g>
      {round ? (
        <circle cx={x + w / 2} cy={y + h / 2} r={w / 2} fill={lit ? GOLD : WHITE} {...stroke} />
      ) : (
        <rect x={x} y={y} width={w} height={h} rx={2.5} fill={lit ? GOLD : WHITE} {...stroke} />
      )}
      <path d={`M${x + w / 2} ${y + 1}v${h - 2}M${x + 1} ${y + h / 2}h${w - 2}`} stroke={INK} strokeWidth={1} opacity={0.5} />
    </g>
  );
}

function Door({ x, w = 13, h = 19, fill = ROSE }: { x: number; w?: number; h?: number; fill?: string }) {
  return <path d={`M${x - w / 2} 0v${-h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V0z`} fill={fill} {...stroke} />;
}

function Awning({ w, y, a = ROSE, b = WHITE }: { w: number; y: number; a?: string; b?: string }) {
  const n = Math.max(4, Math.round(w / 11));
  const step = w / n;
  const x0 = -w / 2;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <path
          key={i}
          d={`M${x0 + i * step} ${y}h${step}v8a${step / 2} ${step / 2} 0 0 1 ${-step} 0z`}
          fill={i % 2 ? b : a}
          {...stroke}
          strokeWidth={1.2}
        />
      ))}
    </g>
  );
}

const ART: Record<string, (p: ArtProps) => ReactNode> = {
  'pink-house': ({ lit }) => (
    <g>
      <rect x={-6 + 16} y={-84} width={8} height={16} fill={WOOD} {...stroke} />
      <rect x={-28} y={-58} width={56} height={58} rx={3} fill={B100} {...stroke} />
      <path d="M-33 -56L0 -88L33 -56z" fill={ROSE} {...stroke} />
      <Win x={-21} y={-46} lit={lit} />
      <Win x={10} y={-46} lit={lit} />
      <Door x={0} />
      <path d="M-24 0h-6M24 0h6" {...stroke} />
    </g>
  ),
  tree: () => (
    <g>
      <path d="M-3 0v-26h6V0" fill={WOOD} {...stroke} />
      <circle cx={-11} cy={-36} r={12} fill={SAGE} {...stroke} />
      <circle cx={11} cy={-38} r={12} fill={SAGE} {...stroke} />
      <circle cx={0} cy={-52} r={16} fill={SAGE} {...stroke} />
      <circle cx={-5} cy={-50} r={2.2} fill={ROSE} />
      <circle cx={8} cy={-42} r={2.2} fill={ROSE} />
      <circle cx={-12} cy={-35} r={2.2} fill={ROSE} />
    </g>
  ),
  cafe: ({ lit }) => (
    <g>
      <rect x={-34} y={-62} width={68} height={62} rx={3} fill={CREAM} {...stroke} />
      <rect x={-37} y={-68} width={74} height={8} rx={3} fill={ROSE} {...stroke} />
      <Awning w={68} y={-48} />
      <rect x={-27} y={-30} width={30} height={22} rx={3} fill={lit ? GOLD : WHITE} {...stroke} />
      <path d="M-12 -30v22" stroke={INK} strokeWidth={1} opacity={0.5} />
      <Door x={18} w={14} h={24} fill={BLUSH} />
      <circle cx={0} cy={-80} r={10} fill={WHITE} {...stroke} />
      <path d="M-5 -82h8v4a4 4 0 0 1-8 0zM3 -81h2a1.6 1.6 0 0 1 0 3.4h-2" fill={WOOD} stroke={INK} strokeWidth={1.1} />
    </g>
  ),
  lamp: ({ lit }) => (
    <g>
      {lit && <circle cx={0} cy={-62} r={16} fill={GOLD} opacity={0.35} />}
      <path d="M-5 0h10M0 0v-54" {...stroke} strokeWidth={2.2} />
      <path d="M-7 -54h14l-3 -14h-8z" fill={lit ? GOLD : CREAM} {...stroke} />
      <path d="M-8 -68h16l-8 -5z" fill={ROSE} {...stroke} />
    </g>
  ),
  'flower-shop': ({ lit }) => (
    <g>
      <path d="M-32 0v-56a32 22 0 0 1 64 0V0z" fill={B50} {...stroke} />
      <Awning w={64} y={-50} a={SAGE} />
      <rect x={-24} y={-32} width={26} height={22} rx={3} fill={lit ? GOLD : WHITE} {...stroke} />
      <Door x={17} w={13} h={22} fill={SAGE_D} />
      <circle cx={0} cy={-70} r={6} fill={ROSE} {...stroke} strokeWidth={1.2} />
      <g>
        <path d="M-30 0v-8h12V0z" fill={WOOD} {...stroke} strokeWidth={1.2} />
        <circle cx={-27} cy={-11} r={3} fill={ROSE} />
        <circle cx={-21} cy={-12} r={3} fill={BLUSH} />
        <circle cx={-24} cy={-15} r={3} fill={GOLD} />
      </g>
    </g>
  ),
  bakery: ({ lit }) => (
    <g>
      <rect x={-33} y={-62} width={66} height={62} rx={3} fill={BEIGE} {...stroke} />
      <path d="M-38 -60L0 -86L38 -60z" fill={WOOD} {...stroke} />
      <Awning w={66} y={-48} a={ROSE_INK} b={B100} />
      <rect x={-26} y={-30} width={28} height={22} rx={3} fill={lit ? GOLD : WHITE} {...stroke} />
      <Door x={18} w={14} h={24} fill={ROSE} />
      <path d="M-8 -66c4-6 12-6 16 0-3-2-5-2-8-1-3-1-5-1-8 1z" fill={GOLD} {...stroke} strokeWidth={1.2} />
    </g>
  ),
  gumball: () => (
    <g>
      <path d="M-10 0h20l-3 -16h-14z" fill={ROSE} {...stroke} />
      <rect x={-6} y={-12} width={12} height={5} rx={1.5} fill={WHITE} {...stroke} strokeWidth={1} />
      <circle cx={0} cy={-32} r={16} fill="rgba(255,255,255,0.75)" {...stroke} />
      {[[-6, -36, '#E9A3AE'], [5, -38, '#9DBE9A'], [-2, -26, '#8FAFCB'], [7, -28, '#F0CF8E'], [-8, -27, '#B9A3D6'], [1, -42, '#E6967A']].map(([x, y, f], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={3.6} fill={f as string} />
      ))}
      <path d="M-4 -48h8v-4h-8z" fill={ROSE} {...stroke} strokeWidth={1} />
    </g>
  ),
  cabinet: ({ lit }) => (
    <g>
      <path d="M-16 0v-58l6 -8h26v66z" fill="#B9A3D6" {...stroke} />
      <rect x={-12} y={-56} width={24} height={18} rx={2} fill={lit ? GOLD : '#5E423B'} {...stroke} strokeWidth={1.2} />
      <path d="M-8 -50h4M6 -46a2 2 0 1 0 4 0" stroke={lit ? INK : '#9CC3D3'} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <path d="M-16 -36h32v8h-32z" fill="#D4C6EA" {...stroke} strokeWidth={1.2} />
      <path d="M-6 -32v-6" stroke={INK} strokeWidth={1.6} />
      <circle cx={-6} cy={-39} r={2.4} fill={ROSE} />
      <circle cx={5} cy={-32} r={2} fill={GOLD} />
      <path d="M-10 -64h20" stroke={ROSE} strokeWidth={3} strokeLinecap="round" />
    </g>
  ),
  arcade: ({ lit }) => (
    <g>
      <rect x={-32} y={-62} width={64} height={62} rx={3} fill={B100} {...stroke} />
      <path d="M-36 -62h72l-6 -14h-60z" fill={ROSE} {...stroke} />
      <rect x={-24} y={-90} width={48} height={16} rx={4} fill="#5E423B" {...stroke} />
      {[-16, -8, 0, 8, 16].map((x, i) => (
        <circle key={x} cx={x} cy={-82} r={2.6} fill={lit || i % 2 ? GOLD : '#E9A3AE'} />
      ))}
      <rect x={-24} y={-50} width={16} height={18} rx={3} fill={lit ? GOLD : SEA} {...stroke} />
      <rect x={8} y={-50} width={16} height={18} rx={3} fill={lit ? GOLD : SEA} {...stroke} />
      <path d="M-20 -38h8M-16 -42v8M14 -40a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" stroke={ROSE_INK} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <Door x={-7} w={14} h={22} fill={ROSE_INK} />
    </g>
  ),
  museum: ({ lit }) => (
    <g>
      <rect x={-38} y={-8} width={76} height={8} fill={BEIGE} {...stroke} />
      <rect x={-34} y={-14} width={68} height={6} fill={CREAM} {...stroke} />
      {[-26, -13, 0, 13, 26].map((x) => (
        <rect key={x} x={x - 3.5} y={-58} width={7} height={44} fill={WHITE} {...stroke} strokeWidth={1.2} />
      ))}
      <rect x={-36} y={-64} width={72} height={6} fill={CREAM} {...stroke} />
      <path d="M-40 -64L0 -88L40 -64z" fill={CREAM} {...stroke} />
      <circle cx={0} cy={-73} r={4} fill={lit ? GOLD : ROSE} {...stroke} strokeWidth={1.1} />
    </g>
  ),
  observatory: ({ lit }) => (
    <g>
      <rect x={-26} y={-44} width={52} height={44} fill={BEIGE} {...stroke} />
      <Win x={-18} y={-34} w={10} h={12} lit={lit} round />
      <Door x={6} w={12} h={18} fill={SEA_D} />
      <path d="M-30 -44a30 30 0 0 1 60 0z" fill={WHITE} {...stroke} />
      <path d="M-4 -73l10 0l-2 29h-6z" fill="#5E423B" opacity={0.85} />
      <path d="M4 -66l20 -18" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <path d="M4 -66l20 -18" stroke={SEA_D} strokeWidth={3} strokeLinecap="round" />
      <path d="M26 -96l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z" fill={GOLD} />
    </g>
  ),
  bench: () => (
    <g>
      <path d="M-20 0v-10M18 0v-10M-16 -2v-10M22 -2v-10" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      <path d="M-24 -11h46l-4 -5h-46z" fill={WOOD} {...stroke} />
      <path d="M-26 -20h46v-6h-46z" fill={WOOD} {...stroke} />
      <path d="M-22 -16v-4M16 -16v-4" stroke={INK} strokeWidth={1.4} />
    </g>
  ),
  bush: () => (
    <g>
      <ellipse cx={0} cy={-2} rx={24} ry={7} fill={SAGE_D} opacity={0.35} />
      <circle cx={-12} cy={-14} r={13} fill={SAGE_D} {...stroke} />
      <circle cx={10} cy={-15} r={14} fill={SAGE} {...stroke} />
      <circle cx={-1} cy={-26} r={13} fill={SAGE} {...stroke} />
      <circle cx={-6} cy={-28} r={2} fill={ROSE} />
      <circle cx={8} cy={-20} r={2} fill={ROSE} />
    </g>
  ),
  mailbox: () => (
    <g>
      <path d="M0 0v-30" stroke={WOOD} strokeWidth={4} strokeLinecap="round" />
      <path d="M-14 -30v-14a10 10 0 0 1 20 0v14z" fill={ROSE} {...stroke} />
      <path d="M-10 -38h12" stroke={WHITE} strokeWidth={1.6} strokeLinecap="round" />
      <path d="M6 -44v-12h9v5h-9" fill={GOLD} {...stroke} strokeWidth={1.2} />
    </g>
  ),
  signpost: () => (
    <g>
      <path d="M0 0v-66" stroke={WOOD} strokeWidth={3.4} strokeLinecap="round" />
      <path d="M2 -62h26l6 5-6 5h-26z" fill={CREAM} {...stroke} />
      <path d="M-2 -46h-24l-6 5 6 5h24z" fill={B100} {...stroke} />
      <path d="M2 -30h20l6 5-6 5h-20z" fill={SEA} {...stroke} />
      <path d="M8 -57h14M-22 -41h14M8 -25h10" stroke={INK} strokeWidth={1.1} opacity={0.5} strokeLinecap="round" />
    </g>
  ),
  picnic: () => (
    <g>
      <path d="M-22 0l8 -18M22 0l-8 -18M-26 -6h12M14 -6h12" stroke={WOOD} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M-26 -18h52l-3 -5h-46z" fill={WOOD} {...stroke} />
      <path d="M-24 -23h48" stroke={ROSE} strokeWidth={3} strokeDasharray="6 6" />
      <circle cx={-6} cy={-27} r={3} fill={ROSE} {...stroke} strokeWidth={1} />
      <path d="M6 -24v-8h7v8" fill={WHITE} {...stroke} strokeWidth={1} />
    </g>
  ),
  statue: () => (
    <g>
      <rect x={-18} y={-10} width={36} height={10} rx={2} fill={BEIGE} {...stroke} />
      <rect x={-12} y={-34} width={24} height={24} fill={CREAM} {...stroke} />
      <path d="M-12 -28h24" stroke={INK} strokeWidth={1} opacity={0.4} />
      <path d="M0 -76l6.5 13.2 14.5 2.1-10.5 10.2 2.5 14.5L0 -42.8-13 -36l2.5-14.5L-21 -60.7l14.5-2.1z" fill={GOLD} {...stroke} />
      <path d="M-4 -64l3 -5" stroke={WHITE} strokeWidth={2} strokeLinecap="round" opacity={0.8} />
    </g>
  ),
  balloon: () => (
    <g>
      <path d="M-6 0l-4 -26M6 0l4 -26" stroke={INK} strokeWidth={1} opacity={0.5} />
      <rect x={-9} y={-34} width={18} height={12} rx={2} fill={WOOD} {...stroke} />
      <path d="M-7 -34l-12 -22M7 -34l12 -22" stroke={INK} strokeWidth={1.1} />
      <path d="M0 -96c-22 0-32 16-30 30 2 12 18 22 24 28h12c6-6 22-16 24-28 2-14-8-30-30-30z" fill={BLUSH} {...stroke} />
      <path d="M0 -96c-9 6-12 20-10 30 1 10 5 20 4 28M0 -96c9 6 12 20 10 30-1 10-5 20-4 28" fill="none" stroke={WHITE} strokeWidth={4} opacity={0.75} />
      <path d="M-6 -38h12" {...stroke} />
    </g>
  ),
  carousel: () => (
    <g>
      <ellipse cx={0} cy={-6} rx={32} ry={9} fill={BEIGE} {...stroke} />
      <path d="M-32 -6v-4a32 9 0 0 1 64 0v4" fill={CREAM} {...stroke} />
      <path d="M-20 -12v-34M0 -10v-38M20 -12v-34" stroke={GOLD} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M-25 -24h10l3 -4h-16zM-5 -22h10l3 -4h-16zM15 -24h10l3 -4h-16z" fill={WHITE} {...stroke} strokeWidth={1.2} />
      <path d="M-34 -46L0 -70L34 -46z" fill={ROSE} {...stroke} />
      <path d="M-34 -46a8 5 0 0 0 17 0a8 5 0 0 0 17 0a8 5 0 0 0 17 0a8 5 0 0 0 17 0" fill={WHITE} {...stroke} strokeWidth={1.2} />
      <path d="M0 -70v-8" {...stroke} />
      <path d="M0 -78l7 3-7 3" fill={GOLD} {...stroke} strokeWidth={1.1} />
    </g>
  ),
  gazebo: ({ lit }) => (
    <g>
      <path d="M-32 0h64l-4 -8h-56z" fill={BEIGE} {...stroke} />
      <path d="M-24 -8v-34M-8 -8v-36M8 -8v-36M24 -8v-34" stroke={WHITE} strokeWidth={4} strokeLinecap="round" />
      <path d="M-24 -8v-34M-8 -8v-36M8 -8v-36M24 -8v-34" stroke={INK} strokeWidth={1} opacity={0.35} />
      <path d="M-26 -22h52" stroke={WOOD} strokeWidth={2} />
      <path d="M-36 -42L0 -66L36 -42c-12 4-60 4-72 0z" fill={SAGE} {...stroke} />
      <path d="M0 -66v-6" {...stroke} />
      <circle cx={0} cy={-74} r={2.6} fill={GOLD} {...stroke} strokeWidth={1.1} />
      {lit && <circle cx={0} cy={-30} r={16} fill={GOLD} opacity={0.35} />}
      <path d="M-4 -30c0-3 3-4 4-2v-6l4 1" fill="none" stroke={ROSE_INK} strokeWidth={1.4} strokeLinecap="round" />
    </g>
  ),
  fountain: () => (
    <g>
      <ellipse cx={0} cy={-10} rx={30} ry={9} fill={SEA} {...stroke} />
      <path d="M-30 -10v4a30 9 0 0 0 60 0v-4" fill={BEIGE} {...stroke} />
      <path d="M-3 -16v-18h6v18" fill={BEIGE} {...stroke} />
      <ellipse cx={0} cy={-34} rx={13} ry={4} fill={SEA} {...stroke} />
      <path d="M0 -38c0-8 0-12 0-14M0 -48c-6 0-12 6-13 14M0 -48c6 0 12 6 13 14" fill="none" stroke={SEA_D} strokeWidth={1.8} strokeLinecap="round" />
      <circle cx={-16} cy={-22} r={1.6} fill={SEA_D} />
      <circle cx={17} cy={-24} r={1.6} fill={SEA_D} />
    </g>
  ),
  library: ({ lit }) => (
    <g>
      <rect x={-36} y={-6} width={72} height={6} fill={BEIGE} {...stroke} />
      <rect x={-32} y={-72} width={64} height={66} fill={CREAM} {...stroke} />
      <path d="M-38 -72L0 -98L38 -72z" fill={B100} {...stroke} />
      <circle cx={0} cy={-80} r={4} fill={ROSE} />
      {[-22, -11, 11, 22].map((x) => (
        <path key={x} d={`M${x} -66v54`} stroke={INK} strokeWidth={2.4} strokeLinecap="round" opacity={0.75} />
      ))}
      <path d="M-7 -6v-20a7 7 0 0 1 14 0v20" fill={lit ? GOLD : BLUSH} {...stroke} />
    </g>
  ),
  'ice-cream': () => (
    <g>
      <circle cx={-12} cy={-6} r={6} fill={WHITE} {...stroke} />
      <circle cx={12} cy={-6} r={6} fill={WHITE} {...stroke} />
      <rect x={-20} y={-32} width={40} height={22} rx={4} fill={B100} {...stroke} />
      <path d="M0 -32v-14" {...stroke} />
      <path d="M-22 -46a22 14 0 0 1 44 0z" fill={WHITE} {...stroke} />
      <path d="M-11 -46a11 13 0 0 1 22 0" fill={ROSE} stroke="none" />
      <path d="M-22 -46a22 14 0 0 1 44 0z" fill="none" {...stroke} />
      <path d="M-4 -16l4 9 4-9z" fill={WOOD} {...stroke} strokeWidth={1.1} />
      <circle cx={0} cy={-19} r={4} fill={BLUSH} {...stroke} strokeWidth={1.1} />
    </g>
  ),
  'clock-tower': ({ lit }) => (
    <g>
      <rect x={-15} y={-104} width={30} height={104} rx={2} fill={BEIGE} {...stroke} />
      <path d="M-18 -104L0 -130L18 -104z" fill={ROSE} {...stroke} />
      <circle cx={0} cy={-86} r={10} fill={WHITE} {...stroke} />
      <path d="M0 -86v-6M0 -86h5" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
      <Win x={-5} y={-62} w={10} h={13} lit={lit} />
      <Win x={-5} y={-40} w={10} h={13} lit={lit} />
      <Door x={0} w={12} h={16} fill={WOOD} />
    </g>
  ),
  greenhouse: () => (
    <g>
      <rect x={-38} y={-10} width={76} height={10} fill={WOOD} {...stroke} />
      <path d="M-34 -10v-30a34 30 0 0 1 68 0v30z" fill={SEA} fillOpacity={0.7} {...stroke} />
      <path d="M-17 -10v-50M0 -10v-60M17 -10v-50M-34 -38h68" stroke={INK} strokeWidth={1.1} opacity={0.5} />
      <circle cx={-20} cy={-18} r={7} fill={SAGE_D} />
      <circle cx={6} cy={-20} r={9} fill={SAGE} />
      <circle cx={22} cy={-17} r={6} fill={SAGE_D} />
      <circle cx={6} cy={-28} r={3} fill={ROSE} />
    </g>
  ),
  pond: () => (
    <g>
      <ellipse cx={0} cy={-9} rx={36} ry={10} fill={SEA} {...stroke} />
      <path d="M-20 -10c4-2 8-2 12 0" stroke={SEA_D} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <ellipse cx={14} cy={-10} rx={7} ry={3} fill={SAGE_D} />
      <circle cx={14} cy={-12} r={2.6} fill={ROSE} />
      <ellipse cx={-6} cy={-6} rx={5} ry={2.2} fill={SAGE_D} />
    </g>
  ),
  'flower-bed': () => {
    // An iso planter box sitting square on its tile, a low mound of blooms on top.
    const H = 12;
    const blooms: [number, number, string][] = [
      [-20, -14, ROSE], [-8, -20, GOLD], [6, -22, BLUSH], [18, -16, ROSE_INK],
      [-12, -8, BLUSH], [2, -12, ROSE], [14, -8, GOLD], [-2, -2, ROSE_INK], [24, -10, BLUSH], [-24, -6, GOLD],
    ];
    return (
      <g>
        <path d={`M-34 ${-H}L0 ${-H + 17}V17L-34 0z`} fill={WOOD} {...stroke} />
        <path d={`M34 ${-H}L0 ${-H + 17}V17L34 0z`} fill="#B08B76" {...stroke} />
        <path d={`M0 ${-H - 17}L34 ${-H}L0 ${-H + 17}L-34 ${-H}z`} fill={WOOD} {...stroke} />
        <path d={`M0 ${-H - 13}L27 ${-H}L0 ${-H + 13}L-27 ${-H}z`} fill="#6E4E3E" />
        {blooms.map(([x, y, c], i) => (
          <g key={i} transform={`translate(${x} ${y - H + 6})`}>
            <ellipse cx={-3} cy={3} rx={4} ry={2.2} fill={SAGE_D} />
            <ellipse cx={3} cy={3} rx={4} ry={2.2} fill={SAGE} />
            <circle r={3.6} fill={c} {...stroke} strokeWidth={1} />
            <circle r={1.2} fill={GOLD} />
          </g>
        ))}
      </g>
    );
  },
  swing: () => (
    <g>
      <path d="M-22 0L-14 -64M-6 0L-14 -64M22 0L14 -64M6 0L14 -64M-16 -64h32" fill="none" stroke={WOOD} strokeWidth={3} strokeLinecap="round" />
      <path d="M-5 -64v42M5 -64v42" stroke={INK} strokeWidth={1.1} />
      <rect x={-9} y={-24} width={18} height={4} rx={2} fill={ROSE} {...stroke} strokeWidth={1.2} />
    </g>
  ),
  'tree-house': ({ lit }) => (
    <g>
      <path d="M-5 0v-80h10V0" fill={WOOD} {...stroke} />
      <circle cx={-22} cy={-90} r={18} fill={SAGE} {...stroke} />
      <circle cx={22} cy={-92} r={18} fill={SAGE} {...stroke} />
      <circle cx={0} cy={-104} r={20} fill={SAGE} {...stroke} />
      <rect x={-20} y={-78} width={40} height={4} fill={WOOD} {...stroke} />
      <rect x={-14} y={-100} width={28} height={22} rx={2} fill={B100} {...stroke} />
      <path d="M-18 -98L0 -114L18 -98z" fill={ROSE} {...stroke} />
      <Win x={-5} y={-94} w={10} h={10} lit={lit} />
      <path d="M-2 -74l-6 74M6 -74l-6 74" stroke={INK} strokeWidth={1} opacity={0.6} />
      <path d="M-6 -60h10M-5 -44h10M-4 -28h10M-3 -12h10" stroke={INK} strokeWidth={1} opacity={0.6} />
    </g>
  ),
  'beach-house': ({ lit }) => (
    <g>
      <path d="M-26 0v-24M-9 0v-24M9 0v-24M26 0v-24" stroke={WOOD} strokeWidth={3} strokeLinecap="round" />
      <rect x={-32} y={-28} width={64} height={5} fill={WOOD} {...stroke} />
      <rect x={-28} y={-70} width={56} height={42} rx={3} fill={WHITE} {...stroke} />
      <path d="M-34 -68L0 -94L34 -68z" fill={SEA_D} {...stroke} />
      <Win x={-20} y={-60} w={13} h={13} lit={lit} round />
      <Door x={12} w={12} h={20} fill={ROSE} />
      <path d="M-30 -36h-2v8M30 -36h2v8" stroke={INK} strokeWidth={1} />
    </g>
  ),
  parasol: () => (
    <g>
      <rect x={-20} y={-4} width={30} height={4} rx={2} fill={ROSE} opacity={0.8} />
      <path d="M2 0L-4 -50" {...stroke} strokeWidth={2} />
      <path d="M-28 -44a24 14 0 0 1 48 -8z" fill={WHITE} {...stroke} />
      <path d="M-16 -47a14 14 0 0 1 16 -10l2 6z" fill={ROSE} stroke="none" />
      <path d="M-28 -44a24 14 0 0 1 48 -8z" fill="none" {...stroke} />
    </g>
  ),
  boat: () => (
    <g>
      <path d="M-30 -4h60" stroke={SEA_D} strokeWidth={2} strokeLinecap="round" />
      <path d="M-24 -12h48l-8 10h-32z" fill={WOOD} {...stroke} />
      <path d="M0 -12v-56" {...stroke} />
      <path d="M2 -66c14 10 18 32 16 50H2z" fill={WHITE} {...stroke} />
      <path d="M-2 -60c-10 8-14 26-14 44h14z" fill={BLUSH} {...stroke} />
      <path d="M0 -68l8 3-8 3" fill={ROSE} {...stroke} strokeWidth={1.1} />
    </g>
  ),
  pier: () => (
    <g>
      <path d="M-30 0v-12M-10 0v-12M10 0v-12M30 0v-12" stroke={WOOD} strokeWidth={3} strokeLinecap="round" />
      <rect x={-34} y={-16} width={68} height={6} rx={2} fill={WOOD} {...stroke} />
      <path d="M-22 -16v6M-6 -16v6M10 -16v6M24 -16v6" stroke={INK} strokeWidth={1} opacity={0.5} />
      <path d="M30 -16v-12" {...stroke} />
      <circle cx={30} cy={-30} r={3} fill={ROSE} {...stroke} strokeWidth={1.1} />
    </g>
  ),
  lighthouse: ({ lit }) => (
    <g>
      {lit && <path d="M0 -112L-60 -126v28z M0 -112L60 -126v28z" fill={GOLD} opacity={0.35} />}
      <path d="M-16 0l5 -96h22l5 96z" fill={WHITE} {...stroke} />
      <path d="M-14.5 -30h29l-1.4 -22h-26.2zM-12 -74h24l-0.8 -14h-22.4z" fill={ROSE} stroke="none" />
      <path d="M-16 0l5 -96h22l5 96z" fill="none" {...stroke} />
      <rect x={-15} y={-100} width={30} height={5} rx={2} fill={INK} />
      <rect x={-9} y={-118} width={18} height={18} rx={3} fill={lit ? GOLD : CREAM} {...stroke} />
      <path d="M-12 -118L0 -132L12 -118z" fill={ROSE_INK} {...stroke} />
      <Door x={0} w={10} h={14} fill={WOOD} />
    </g>
  ),
  'hill-house': ({ lit }) => (
    <g>
      <path d="M-62 0v-6h124v6" fill={SAGE} stroke="none" />
      <rect x={-50} y={-76} width={100} height={76} rx={4} fill={B100} {...stroke} />
      <path d="M-58 -74L0 -118L58 -74z" fill={ROSE_INK} {...stroke} />
      <path d="M0 -84c-3-5-11-4-11 2 0 5 6 8 11 12 5-4 11-7 11-12 0-6-8-7-11-2z" fill={lit ? GOLD : BLUSH} {...stroke} strokeWidth={1.3} />
      <Win x={-38} y={-62} w={14} h={15} lit={lit} />
      <Win x={24} y={-62} w={14} h={15} lit={lit} />
      <Win x={-38} y={-34} w={14} h={15} lit={lit} />
      <Win x={24} y={-34} w={14} h={15} lit={lit} />
      <path d="M-11 0v-24a11 11 0 0 1 22 0V0z" fill={ROSE} {...stroke} />
      <path d="M0 -35V0" stroke={INK} strokeWidth={1.1} opacity={0.6} />
      <path d="M38 -96v-22l12 5-12 5" fill={ROSE} {...stroke} strokeWidth={1.3} />
    </g>
  ),
};

export function WorldArt({ id, lit }: { id: string; lit?: boolean }) {
  const draw = ART[id];
  return draw ? <>{draw({ lit })}</> : null;
}
