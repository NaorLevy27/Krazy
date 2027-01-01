import { setById, SKILL_DOLLS, STORY, type Doll } from '@krazy/economy';
import { statueUrl } from '@krazy/ui';
import { registry } from '../app/games';

const isMonth = (d: Doll) => d.kind === 'league' || d.kind === 'season';
export const skillOf = (d: Doll) => SKILL_DOLLS.find((s) => s.id === d.skill);
export const dollName = (d: Doll): string => (d.kind === 'game' ? registry.get(d.game!).meta.name : d.kind === 'story' ? STORY[d.chapter!]!.name : isMonth(d) ? new Date(`${d.week!.key}T12:00`).toLocaleDateString('he-IL', { month: 'long' }) : d.kind === 'set' ? `סט ${setById(d.set!)!.name}` : (skillOf(d)?.name ?? ''));

/** The name of its shape. */
export const shapeOf = (d: Doll) => (d.kind === 'game' ? d.game! : d.kind === 'skill' ? `skill:${d.skill}` : d.kind === 'set' ? `set:${d.set}` : d.kind === 'story' ? `story:${d.chapter}` : d.kind);
/** An old statue on its base, in the shape of what it was earned for. What it is made of says how far. */
export function DollPic({ d, size = 72 }: { d: Doll; size?: number }) {
  const tier = d.kind === 'story' && d.tier ? 3 : d.tier;
  return (
    <span className={`doll is-t${tier}`} style={{ '--s': `${size}px` } as React.CSSProperties}>
      <img src={statueUrl(shapeOf(d), tier)} alt="" draggable={false} />
    </span>
  );
}
