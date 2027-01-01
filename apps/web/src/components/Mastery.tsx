import { FRAMES, MASTERY, noMastery, RARITY_NAME, rankRarity } from '@krazy/economy';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { registry } from '../app/games';
import { recordText, topRecord, useRecords } from '../app/records';
import { toName } from '../app/labels';
import { GameIcon } from './GameIcon';
import { Sheet } from './Sheet';
import { frameHue, setFrame, useFrame } from '../app/frames';
import { useWallet } from '../app/wallet';
import '../styles/season.css';

/** On a game's own screen: its badge, the way to the next one, and its frame. */
export function MasteryStrip({ game }: { game: string }) {
  const m = useWallet().mastery.get(game) ?? noMastery;
  const frame = useFrame(game, m);
  const can = m.step !== null && FRAMES.includes(m.step.id), from = m.step?.at ?? 0;
  return (
    <section className="mst" aria-label="תג שליטה" style={{ '--hue': frameHue(game) } as React.CSSProperties}>
      <ol>
        {MASTERY.map((s, i) => (
          <li key={s.id} className={i < m.rank ? 'is-on' : ''} aria-label={`${s.name}, מ־${s.at} כוכבים${i < m.rank ? ', הושג' : ''}`}>
            {s.icon}
            <small>{s.at}</small>
          </li>
        ))}
      </ol>
      <span>
        <b>{m.step ? `דרגת ${m.step.name}` : 'עוד אין דרגה'} {m.step && <Rank rank={m.rank} />}</b>
        {m.next ? (
          <>
            <i>
              <i style={{ transform: `scaleX(${(m.points - from) / (m.next.at - from)})` }} />
            </i>
            <small>
              {m.points}/{m.next.at} ⭐ {toName(m.next.name)}
              {FRAMES.includes(m.next.id) && ' ולמסגרת'}
            </small>
          </>
        ) : (
          <small>{m.points} ⭐. הגעת לפסגה של המשחק הזה</small>
        )}
      </span>
      {can && (
        <button aria-pressed={frame !== null} onClick={() => setFrame(game, frame === null)}>
          🖼️ מסגרת{frame ? ' ✓' : ''}
        </button>
      )}
    </section>
  );
}
/** How rare a game's machine is, by its rank: the same four words as for everything in the arcade. */
export const Rank = ({ rank }: { rank: number }) => <em className={`rar is-${rankRarity(rank)}`}>{RARITY_NAME[rankRarity(rank)]}</em>;
/** The badge alone, for a tile. */
export function MasteryMark({ game }: { game: string }) {
  const m = useWallet().mastery.get(game);
  return m?.step ? <i className={`mst-mark is-${rankRarity(m.rank)}`} aria-label={`תג ${m.step.name}, ${RARITY_NAME[rankRarity(m.rank)]}`}>{m.step.icon}</i> : null;
}
/** How far the next rank is, under a tile. */
export function MasteryBar({ game }: { game: string }) {
  const m = useWallet().mastery.get(game) ?? noMastery, from = m.step?.at ?? 0;
  return (
    <span className="lib__up" aria-hidden="true">
      <i style={{ width: `${m.next ? Math.min(100, ((m.points - from) / (m.next.at - from)) * 100) : 100}%` }} />
    </span>
  );
}
/** All the ranks in one line, and behind it every game with its own. */
export function MasteryCard() {
  const navigate = useNavigate(), { mastery } = useWallet(), records = useRecords(), [open, setOpen] = useState(false);
  const rows = registry.list().map((g) => ({ g, m: mastery.get(g.meta.id) ?? noMastery })).sort((a, b) => b.m.points - a.m.points);
  return (
    <>
      <button className="mst-card" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <b>השליטה שלי</b>
        <span>
          {[...MASTERY].reverse().map((s, i) => (
            <i key={s.id}>
              {s.icon} {rows.filter((r) => r.m.rank === MASTERY.length - i).length}
            </i>
          ))}
        </span>
        ‹
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label="השליטה שלי">
        {open && (
          <div className="mst-all">
            <h2>השליטה שלי</h2>
            <p>כל כוכב במשחק מקרב לדרגה הבאה, וברמה קשה מקבלים יותר:</p>
            <ol>
              {MASTERY.map((s, i) => (
                <li key={s.id}>
                  {s.icon} {s.name} <Rank rank={i + 1} />
                  <b>{s.at} ⭐</b>
                </li>
              ))}
            </ol>
            {rows.map(({ g, m }) => {
              const r = topRecord(records, g.meta.id);
              return (
                <button key={g.meta.id} onClick={() => navigate(`/stages/${g.meta.id}`)}>
                  <GameIcon id={g.meta.id} size={34} />
                  <span>
                    <b>{g.meta.name}</b> {m.step && <Rank rank={m.rank} />}
                    <small>
                      {m.next ? `${m.points}/${m.next.at} ⭐ ${toName(m.next.name)}` : `${m.points} ⭐, הפסגה`}
                      {r && ` · 🏁 ${recordText(r.result)}`}
                    </small>
                  </span>
                  <i>{m.step?.icon ?? '·'}</i>
                </button>
              );
            })}
          </div>
        )}
      </Sheet>
    </>
  );
}
