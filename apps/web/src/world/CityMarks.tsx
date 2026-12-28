import { city as rules, CITY, isCityKind, itemById, tierOf, type CityKind, type Layout } from '@krazy/economy';
import { isoTile, PixelSignAt } from '@krazy/ui';
import { useWallet } from '../app/wallet';
import { useCity, useCityNow } from '../online/city';
import { brief, clock, RESOURCE } from './cityText';

export interface Float {
  readonly id: number;
  readonly kind: CityKind;
  readonly text: string;
}

/** How tall a building stands on the map, so its sign clears the roof. */
function heightOf(kind: CityKind, level: number): number {
  const l = tierOf(kind, Math.max(1, level));
  if (kind === 'hall') return [108, 136, 182, 192, 200][l - 1]!;
  const like = CITY.buildings[kind].like ?? kind;
  if (like === 'house') return [54, 62, 82, 104, 194][l - 1]!;
  if (like === 'quarry') return l >= 3 ? 94 : 80;
  if (like === 'mill') return l >= 4 ? 88 : 64;
  if (kind === 'workshop') return 96;
  if (kind === 'hill-house') return 142;
  return kind === 'lighthouse' || kind === 'clock-tower' || kind === 'tree-house' ? 100 : 68;
}

/** A bubble comes up once this much of a building is full: minutes, not hours. */
export const WORTH = 0.02;

const FONT = 'Nunito Variable, Rubik Variable, sans-serif';

/** Over the city's own buildings: what waits to be collected, work under way, and what just came in. */
export function CityMarks({ layout, floats, hide, onCollect }: { layout: Layout; floats: readonly Float[]; hide?: string | null; onCollect(kind: CityKind): void }) {
  const { city } = useCity();
  const { stars } = useWallet();
  const now = useCityNow();
  if (!city) return null;
  const goal = rules.nextGoal(city);
  const open = !rules.obstacles(city, goal, stars).length;
  return (
    <g className="marks">
      {layout
        .filter((p) => isCityKind(p.itemId) && p.id !== hide)
        .map((p) => {
          const kind = p.itemId as CityKind;
          const s = itemById(kind)!.size;
          const at = isoTile(p.c + (s - 1) / 2, p.r + (s - 1) / 2);
          const top = at.y - heightOf(kind, rules.levelOf(city, kind));
          const job = city.jobs.find((j) => j.target === kind);
          const haul = rules.haulOf(city, kind, now);
          const share = haul ? rules.waiting(city, kind, now) / rules.capacityOf(city, kind) : 0;
          const full = share >= 0.999;
          return (
            <g key={p.id} transform={`translate(${at.x} ${top})`}>
              {job ? (
                <g className="marks__job">
                  <rect x={-31} y={-9} width={62} height={20} rx={3} />
                  <rect x={-29} y={7} width={58 * Math.min(1, Math.max(0, (now - job.start) / Math.max(1, job.end - job.start)))} height={3} className="marks__fill" />
                  <text y={4} textAnchor="middle" fontFamily={FONT}>
                    {clock(job.end - now)}
                  </text>
                </g>
              ) : haul && haul.amount >= 1 && share >= WORTH ? (
                <g
                  className={`marks__haul ${full ? 'is-full' : ''}`}
                  role="button"
                  aria-label={`לאסוף ${haul.amount} ${RESOURCE[haul.resource]}`}
                  // The bubble is its own button: the map under it neither pans nor hears the tap.
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  onClick={() => onCollect(kind)}
                >
                  <rect x={-32} y={-24} width={64} height={48} fill="transparent" />
                  <path d="M-25 -13h50v22h-20l-5 6l-5 -6h-20z" />
                  <PixelSignAt id={haul.resource} x={-22} y={-10} size={16} />
                  <text x={9} y={3.5} textAnchor="middle" fontFamily={FONT}>
                    {haul.amount < 10_000 ? brief(haul.amount) : `${Math.floor(haul.amount / 1000)}K`}
                  </text>
                </g>
              ) : (
                open && kind === goal && (
                  <g className="marks__up" aria-hidden="true">
                    <path d="M0 -12l10 10h-6v9h-8v-9h-6z" />
                  </g>
                )
              )}
              {floats
                .filter((f) => f.kind === kind)
                .map((f) => (
                  <text key={f.id} className="marks__float" textAnchor="middle" fontFamily={FONT}>
                    {f.text}
                  </text>
                ))}
            </g>
          );
        })}
    </g>
  );
}
