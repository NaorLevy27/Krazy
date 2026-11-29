import { CategoryIllustration, IconBack } from '@krazy/ui';
import { useNavigate } from 'react-router-dom';
import { registry } from '../app/games';
import { gx } from '../app/settings';
import { WalletStars } from '../components/WalletStars';
import { playPath } from '../session/challenge';
import { freshSeed } from '../worker/client';
import { NpcLine } from '../world/NpcLine';

/** The arcade: a door to the short games, for a break between bigger puzzles. Same stars as anywhere. */
export function Arcade() {
  const navigate = useNavigate();
  // Quick, light games: reflexes, memory, a few questions. The bigger puzzles live in the games list.
  const QUICK = ['glance', 'sequence', 'pairs', 'trivia', 'dartle', 'magnitudle'];
  const quick = QUICK.map((id) => registry.get(id)).filter((g): g is NonNullable<typeof g> => !!g);
  const play = (id: string) => void freshSeed(id, 2).then((seed) => navigate(playPath(id, seed, 2)));
  return (
    <div className="page venue">
      <header className="shop__head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="חזרה">
          <IconBack />
        </button>
        <h1 className="shop__title">מכון המשחקים</h1>
        <WalletStars />
      </header>
      <NpcLine who="max" text={gx('[ברוכה|ברוך] הבא[ה|]! משחק קצר אחד, ואז [חוזרת|חוזר] לפאזלים הגדולים. הכוכבים פה כמו בכל מקום.')} />
      <div className="venue__list">
        {quick.map((g) => (
          <button key={g.meta.id} className="venue__row" onClick={() => play(g.meta.id)}>
            <CategoryIllustration category={g.meta.category} size={40} />
            <span>
              <b>{g.meta.name}</b>
              <small>
                {g.meta.tagline} · כ־{g.meta.minutes} דק׳
              </small>
            </span>
            <span className="venue__go">▶</span>
          </button>
        ))}
      </div>
    </div>
  );
}
