import { LEAGUES, setById, SKILL_DOLLS, storyDoll, type Doll } from '@krazy/economy';
import { frameHue } from '../app/frames';
import { registry } from '../app/games';
import { GameIcon } from '../components/GameIcon';
import { KrazykPic } from './KrazykPic';

const isMonth = (d: Doll) => d.kind === 'league' || d.kind === 'season';
const BASE = ['#5c48bd', '#c9834f', '#dfe6ff', '#ffd23f', '#ff5ca8'], DARK = ['#3a2a80', '#8a5328', '#97a3c8', '#b87900', '#a01a6a'];
export const skillOf = (d: Doll) => SKILL_DOLLS.find((s) => s.id === d.skill);
export const dollName = (d: Doll): string => (d.kind === 'game' ? registry.get(d.game!).meta.name : d.kind === 'story' ? (d.tier ? storyDoll(d.chapter!).name : `פרק ${d.chapter! + 1}`) : isMonth(d) ? new Date(`${d.week!.key}T12:00`).toLocaleDateString('he-IL', { month: 'long' }) : d.kind === 'set' ? `סט ${setById(d.set!)!.name}` : (skillOf(d)?.name ?? ''));

/** A little figure on a base, holding up what it was earned for. The base and what it wears say how far. */
export function DollPic({ d, size = 72 }: { d: Doll; size?: number }) {
  const hue = frameHue(d.id), c = `hsl(${hue} 70% 58%)`, k = `hsl(${hue} 65% 36%)`, b = BASE[d.tier]!, bk = DARK[d.tier]!;
  // Whoever stands on a chapter's doll is met only when it is earned.
  const story = d.kind === 'story' && d.tier ? storyDoll(d.chapter!) : null;
  return (
    <span className={`doll is-t${d.kind === 'story' && d.tier ? 3 : d.tier}`} style={{ '--s': `${size}px` } as React.CSSProperties}>
      <svg viewBox="0 0 24 32" shapeRendering="crispEdges" aria-hidden="true">
        {!story && (
          <>
            {d.tier > 1 && <path d="M4 18h16v8H4z" fill={bk} />}
            <path d="M7 7h10v1h1v8h-1v1h1v8h-3v2h-2v-3h-2v3H9v-2H6v-8h1v-1H6V8h1z" fill="#150d3a" />
            <path d="M8 8h8v8H8zM7 9h10v6H7z" fill="#ffe0bd" />
            <path d="M8 8h8v2H8zM7 9h2v2H7zM15 9h2v2h-2z" fill={k} />
            <path d="M9 11h2v2H9zM13 11h2v2h-2z" fill="#150d3a" />
            <path d="M10 14h4v1h-4z" fill="#c2405a" />
            <path d="M8 17h8v7H8z" fill={c} />
            <path d="M14 17h2v7h-2z" fill={k} />
            <path d="M4 8h2v10H4zM18 8h2v10h-2z" fill="#150d3a" />
            <path d="M5 9h1v9H5zM18 9h1v9h-1z" fill={c} />
          </>
        )}
        <path d="M3 26h18v6H3z" fill="#150d3a" />
        <path d="M4 27h16v4H4z" fill={story ? '#ffd23f' : b} />
        <path d="M4 29h16v2H4z" fill={story ? '#b87900' : bk} />
      </svg>
      {story ? <KrazykPic machine={story.series} i={story.i} size={Math.round(size * 0.86)} mute /> : <i className="doll__sign">{d.kind === 'game' ? <GameIcon id={d.game!} size={Math.round(size * 0.34)} /> : <b style={{ fontSize: size * 0.24 }}>{d.kind === 'story' ? '📖' : d.kind === 'season' ? '🏆' : d.kind === 'league' ? LEAGUES[d.week!.league]!.icon : d.kind === 'set' ? setById(d.set!)!.icon : skillOf(d)?.icon}</b>}</i>}
    </span>
  );
}
