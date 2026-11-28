import type { ReactNode } from 'react';

/*
 * The world of Krazy: buildings and props drawn in the brand palette with a soft chocolate
 * outline. Every piece is drawn around its own origin (bottom-center on the ground line), so
 * a scene only has to translate it into place.
 */

const INK = '#76564E';
const BLUSH = '#E9BFC2';
const ROSE = '#D99DA5';
const ROSE_INK = '#B86E7B';
const B100 = '#F6DFE0';
const B50 = '#FBEEEE';
const BEIGE = '#EFE3DD';
const WHITE = '#FFFFFF';
const CREAM = '#FFF8F1';
const SAGE = '#C5D6BF';
const SAGE_D = '#9DB89A';
const SEA = '#CFE0E2';
const SEA_D = '#A9C7CC';
const SAND = '#F4E7D8';
const WOOD = '#C9A48F';
const GOLD = '#F0CF8E';

const stroke = { stroke: INK, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export const GROUND = 196;
export const SCENE_W = 360;
export const SCENE_H = 220;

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
  'flower-bed': () => (
    <g>
      {[-18, -9, 0, 9, 18].map((x, i) => (
        <g key={x}>
          <path d={`M${x} -6v-${10 + (i % 2) * 4}`} stroke={SAGE_D} strokeWidth={1.6} strokeLinecap="round" />
          <circle cx={x} cy={-18 - (i % 2) * 4} r={4} fill={[ROSE, GOLD, BLUSH, ROSE_INK, GOLD][i]} {...stroke} strokeWidth={1.1} />
        </g>
      ))}
      <path d="M-26 0a26 9 0 0 1 52 0z" fill={WOOD} {...stroke} />
    </g>
  ),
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

/** A standalone thumbnail of one item, for the shop. */
export function WorldThumb({ id, size = 96, lit }: { id: string; size?: number; lit?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="-70 -140 140 148" aria-hidden="true">
      <ellipse cx={0} cy={2} rx={46} ry={5} fill={BEIGE} />
      <WorldArt id={id} lit={lit} />
    </svg>
  );
}

/* ---------------- scenes ---------------- */

export type SceneId = 'street' | 'square' | 'garden' | 'beach' | 'home';

function Backdrop({ scene, dusk }: { scene: SceneId; dusk?: boolean }) {
  const sky = dusk ? '#F3DCD8' : '#FBF6F2';
  return (
    <g>
      <rect width={SCENE_W} height={SCENE_H} fill={sky} />
      {dusk && [30, 90, 150, 240, 300, 330].map((x, i) => <circle key={x} cx={x} cy={18 + (i % 3) * 14} r={1.4} fill={WHITE} />)}
      {scene === 'street' && (
        <g>
          <path d="M0 160c40-18 80-18 120-6s90 12 130-4 80-8 110 2V196H0z" fill={B100} opacity={0.6} />
          <path d="M52 40c2-8 16-8 18 0 6-2 10 4 6 8H48c-4-4 0-10 4-8z" fill={WHITE} />
          <rect y={GROUND} width={SCENE_W} height={SCENE_H - GROUND} fill={BEIGE} />
          <path d="M12 209h22M56 209h22M100 209h22M144 209h22M188 209h22M232 209h22M276 209h22M320 209h22" stroke={WHITE} strokeWidth={3} strokeLinecap="round" />
        </g>
      )}
      {scene === 'square' && (
        <g>
          <defs>
            <pattern id="sq-check" width={16} height={16} patternUnits="userSpaceOnUse">
              <rect width={8} height={8} fill={BLUSH} opacity={0.55} />
              <rect x={8} y={8} width={8} height={8} fill={BLUSH} opacity={0.55} />
            </pattern>
          </defs>
          <path d="M0 150h30v-20h24v20h20v-28h26v28h40v-16h22v16h60v-24h24v24h40v-12h28v12h46V196H0z" fill={B100} opacity={0.55} />
          <rect y={GROUND} width={SCENE_W} height={SCENE_H - GROUND} fill={B50} />
          <rect y={GROUND} width={SCENE_W} height={SCENE_H - GROUND} fill="url(#sq-check)" />
        </g>
      )}
      {scene === 'garden' && (
        <g>
          <path d="M0 150c50-30 110-30 170-8s130 18 190-6V196H0z" fill={SAGE} opacity={0.5} />
          <path d="M0 172c60-16 120-14 180-2s120 8 180-4V196H0z" fill={SAGE} opacity={0.6} />
          <rect y={GROUND} width={SCENE_W} height={SCENE_H - GROUND} fill={SAGE} />
        </g>
      )}
      {scene === 'beach' && (
        <g>
          <circle cx={290} cy={58} r={18} fill={GOLD} opacity={0.45} />
          <rect y={158} width={SCENE_W} height={40} fill={SEA} />
          <path d="M20 170c6-4 12-4 18 0M90 178c6-4 12-4 18 0M170 168c6-4 12-4 18 0M250 176c6-4 12-4 18 0" stroke={SEA_D} strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <path d="M0 190c60-6 120-6 180 0s120 6 180 0V220H0z" fill={SAND} />
        </g>
      )}
      {scene === 'home' && (
        <g>
          <path d="M0 196c50-60 120-80 180-80s130 20 180 80z" fill={B100} />
          <path d="M40 80l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill={ROSE} />
          <path d="M318 60l2.4 5.6 5.6 2.4-5.6 2.4-2.4 5.6-2.4-5.6-5.6-2.4 5.6-2.4z" fill={BLUSH} />
          <rect y={GROUND} width={SCENE_W} height={SCENE_H - GROUND} fill={SAGE} />
        </g>
      )}
    </g>
  );
}

export interface SceneSlot {
  id: string;
  name: string;
  x: number;
  w: number;
  h: number;
  price: number;
}

interface SceneProps {
  scene: SceneId;
  slots: SceneSlot[];
  owned: ReadonlySet<string>;
  /** The item just built, for its entrance animation. */
  fresh?: string | null;
  lit?: boolean;
  interactive?: boolean;
  onSlot?: (id: string) => void;
  label: string;
}

export function WorldScene({ scene, slots, owned, fresh, lit, interactive = true, onSlot, label }: SceneProps) {
  return (
    <svg className="k-scene" viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} role="img" aria-label={label}>
      <Backdrop scene={scene} dusk={lit} />
      {slots.map((slot) => {
        const built = owned.has(slot.id);
        if (built) {
          return (
            <g
              key={slot.id}
              transform={`translate(${slot.x} ${GROUND})`}
              className={`k-scene__item ${fresh === slot.id ? 'is-fresh' : ''}`}
              onClick={interactive ? () => onSlot?.(slot.id) : undefined}
            >
              <g className="k-scene__pop">
                <WorldArt id={slot.id} lit={lit} />
              </g>
            </g>
          );
        }
        if (!interactive) return null;
        const h = Math.min(slot.h, 96);
        return (
          <g
            key={slot.id}
            transform={`translate(${slot.x} ${GROUND})`}
            className="k-scene__slot"
            role="button"
            tabIndex={0}
            aria-label={`לבנות ${slot.name} ב-${slot.price} כוכבים`}
            onClick={() => onSlot?.(slot.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSlot?.(slot.id)}
          >
            <rect x={-slot.w / 2} y={-h} width={slot.w} height={h - 2} rx={10} fill={WHITE} fillOpacity={0.55} stroke={ROSE} strokeWidth={1.4} strokeDasharray="4 4" />
            <circle cx={0} cy={-h / 2 - 6} r={9} fill={BLUSH} />
            <path d={`M-4 ${-h / 2 - 6}h8M0 ${-h / 2 - 10}v8`} stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
            <text x={0} y={-h / 2 + 14} textAnchor="middle" fontSize={10} fontWeight={700} fill={INK} fontFamily="Nunito Variable, sans-serif">
              ★ {slot.price}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
