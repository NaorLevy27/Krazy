import { MASTERY, noMastery } from '@krazy/economy';
import { cabinet } from '@krazy/ui';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { frameHue } from '../app/frames';
import { registry } from '../app/games';
import { DIFFICULTY_LABEL } from '../app/labels';
import { useLevels } from '../app/room';
import { useWallet } from '../app/wallet';
import { serialText, useSerials } from '../online/serials';

const TOP = MASTERY.length;
/** The games nearest to a golden machine, the nearest first. */
export function useGold() {
  const { mastery } = useWallet(), levels = useLevels();
  return useMemo(
    () =>
      registry
        .list()
        .map((g) => {
          const m = mastery.get(g.meta.id) ?? noMastery, at = levels.get(g.meta.id) ?? new Set<number>();
          return { game: g.meta.id, name: g.meta.name, rank: m.rank, points: m.points, at, golden: m.rank >= TOP && at.size === 5, near: Math.min(1, m.points / MASTERY[TOP - 1]!.at) + at.size / 5 };
        })
        .sort((a, b) => Number(b.golden) - Number(a.golden) || b.near - a.near),
    [mastery, levels],
  );
}
/** What the golden wing is for, and how far each game is. */
export function GoldSheet() {
  const navigate = useNavigate(), all = useGold(), need = MASTERY[TOP - 1]!, serials = useSerials();
  const pics = useMemo(() => new Map(all.slice(0, 8).map((g) => [g.game, cabinet(frameHue(g.game), g.golden ? 5 : Math.max(1, g.rank)).toDataURL()])), [all]);
  return (
    <div className="gold">
      <h2>🏆 מכונות הזהב</h2>
      <p>
        {need.at} ⭐ במשחק ופתרון בכל חמש הרמות הופכים את המכונה שלו לזהב. אי אפשר לקנות אותה.
      </p>
      <ul>
        {all.slice(0, 8).map((g) => (
          <li key={g.game} className={g.golden ? 'is-golden' : ''}>
            <button onClick={() => navigate(`/stages/${g.game}`)}>
              <img className="kzk" src={pics.get(g.game)} width={32} height={72} alt="" />
              <span>
                <b>{g.name}</b>
                <i>
                  <i style={{ width: `${Math.min(100, (g.points / need.at) * 100)}%` }} />
                </i>
                <small>
                  {g.golden ? `מכונת זהב${serials[`gold:${g.game}`] ? ` · ${serialText(serials[`gold:${g.game}`]!)}` : ' ✓'}` : `${Math.min(g.points, need.at)}/${need.at} ⭐`}
                </small>
              </span>
              <span className="gold__levels" role="img" aria-label={`נפתר ב־${g.at.size} מתוך 5 רמות`}>
                {([1, 2, 3, 4, 5] as const).map((d) => (
                  <em key={d} className={g.at.has(d) ? 'is-on' : ''} title={DIFFICULTY_LABEL[d]} />
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
