import { KIND_LABEL, type ItemKind } from '@krazy/economy';
import { useRail } from './useRail';

export type KindFilter = ItemKind | 'all';

/** "All · buildings · nature · decor..." over a grid: only the kinds that are there. */
export function KindChips({ kinds, value, onChange }: { kinds: readonly { kind: ItemKind; count: number }[]; value: KindFilter; onChange(k: KindFilter): void }) {
  const rail = useRail<HTMLDivElement>(value);
  if (kinds.length < 2) return null;
  const total = kinds.reduce((n, k) => n + k.count, 0);
  return (
    <div {...rail} className="kind-chips" role="radiogroup" aria-label="סוג">
      {[{ kind: 'all' as const, count: total }, ...kinds].map((k) => (
        <button key={k.kind} role="radio" aria-checked={value === k.kind} className={value === k.kind ? 'is-on' : ''} onClick={() => onChange(k.kind)}>
          {k.kind === 'all' ? 'הכול' : KIND_LABEL[k.kind]}
          <small>{k.count}</small>
        </button>
      ))}
    </div>
  );
}
