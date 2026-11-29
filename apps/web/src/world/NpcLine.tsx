import { NPCS, type NpcId } from './npcs';

/** One resident saying one short thing: their face, their name, their line. */
export function NpcLine({ who, text }: { who: NpcId; text: string }) {
  const npc = NPCS[who];
  return (
    <div className="npc-line">
      <span className="npc-line__face" style={{ background: npc.color }} aria-hidden="true">
        {npc.emoji}
      </span>
      <p>
        <b>
          {npc.name}, {npc.role}
        </b>
        {text}
      </p>
    </div>
  );
}
