import { setById } from '@krazy/economy';
import { cabinet, CABINET } from '@krazy/ui';
import { useMemo, type ReactNode } from 'react';
import { frameHue } from '../app/frames';
import { DollPic } from '../arcade/DollPic';
import type { Den } from './den';
import '../styles/sets.css';

/** A corner of a player's arcade, with them in front of it. */
export function DenView({ den, children }: { den: Den | null; children: ReactNode }) {
  const pics = useMemo(() => den?.top.map(([game, rank]) => cabinet(frameHue(game), rank).toDataURL()) ?? [], [den]);
  if (!den) return <span className="den is-bare">{children}</span>;
  return (
    <span className={`den is-wall-${den.wall} is-floor-${den.floor}`} style={{ '--neon': den.neon } as React.CSSProperties}>
      {den.sign && (
        <em className={`den__sign ${den.frame !== 'plain' ? `sign is-sign-${den.frame}` : ''}`} dir="auto">
          {den.frame !== 'plain' && <i aria-hidden="true">{setById(den.frame)?.icon}</i>}
          {den.sign}
        </em>
      )}
      {pics.map((src, i) => (
        <img key={i} className="kzk" src={src} width={CABINET.w * 1.5} height={CABINET.h * 1.5} alt="" />
      ))}
      {den.doll && (
        <span className="den__doll">
          <DollPic d={den.doll} size={38} />
        </span>
      )}
      {children}
    </span>
  );
}
