import { MASTERY, type Mastered } from '@krazy/economy';
import { registry } from '../app/games';

/** The best badge a player has, as it travels with their picture: "zip:3". */
export function bestBadge(m: ReadonlyMap<string, Mastered>): string | null {
  const top = [...m].filter(([, x]) => x.rank > 0).sort((a, b) => b[1].rank - a[1].rank || b[1].points - a[1].points)[0];
  return top ? `${top[0]}:${top[1].rank}` : null;
}
/** "🥇 זיפ", or nothing for what isn't one. It comes from someone else's phone, so it is read with care. */
export function badgeLine(raw: unknown): string | null {
  const [game, rank] = typeof raw === 'string' ? raw.split(':') : [];
  const step = MASTERY[Number(rank) - 1];
  return game && step && registry.has(game) ? `${step.icon} ${registry.get(game).meta.name}` : null;
}
