import { krazykAt } from '@krazy/economy';
import { krazykUrl, type KrazykFace, type KrazykLight } from '@krazy/ui';

export function KrazykPic({ machine, i, how = '', face = '', size = 48, className = '', mute = false }: { machine: string; i: number; how?: KrazykLight; face?: KrazykFace; size?: number; className?: string; mute?: boolean }) {
  const k = krazykAt(machine, i);
  return <img className={`kzk ${className}`} src={krazykUrl(k, how, face)} width={size} height={size} alt={mute ? '' : how === 'shadow' ? 'קרייזיק שעוד לא נתפס' : k.name} draggable={false} />;
}
