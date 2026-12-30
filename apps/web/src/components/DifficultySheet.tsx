import { DIFFICULTIES, type AnyGameModule, type Difficulty } from '@krazy/game-sdk';
import { DIFFICULTY_LABEL } from '../app/labels';
import { levelNote } from '../app/levelNotes';
import { Heart } from '@krazy/ui';
import { recordAt, recordText, useRecords } from '../app/records';
import { MasteryStrip } from './Mastery';
import { Sheet } from './Sheet';
import '../styles/ghost.css';

interface Props {
  game: AnyGameModule | null;
  onPick(difficulty: Difficulty): void;
  /** For once-a-day games: open today's puzzle. */
  onDaily?(): void;
  /** Open the game's stage map. */
  onStages?(): void;
  /** Kept first in the list. */
  favorite?: boolean;
  onFavorite?(): void;
  onClose(): void;
}

export function DifficultySheet({ game, onPick, onDaily, onStages, favorite, onFavorite, onClose }: Props) {
  const records = useRecords(), best = (d: Difficulty) => game && recordAt(records, game.meta.id, d);
  return (
    <Sheet open={game !== null} onClose={onClose} label="בחירת רמה">
      {game && (
        <div className="levels">
          <h2 className="levels__title">
            {game.meta.name}
            {onFavorite && (
              <button className="levels__fav" aria-pressed={favorite} aria-label={favorite ? 'להסיר מהמועדפים' : 'להוסיף למועדפים'} onClick={onFavorite}>
                <Heart size={22} filled={favorite} color="var(--dusty-rose)" />
              </button>
            )}
          </h2>
          <div className="levels__modes">
            {onStages && (
              <button className="k-btn k-btn--primary" onClick={onStages}>
                שלבים
              </button>
            )}
            {game.meta.daily && onDaily && (
              <button className="k-btn k-btn--secondary" onClick={onDaily}>
                האתגר של היום
              </button>
            )}
          </div>
          <MasteryStrip game={game.meta.id} />
          <p className="levels__sub">שלבים: מסלול שמתחיל קל ומתקדם. משחק חופשי: לוח חדש בכל פעם, ברמה שבוחרים:</p>
          <div className="levels__list">
            {DIFFICULTIES.map((d) => (
              <button key={d} className="level" onClick={() => onPick(d)}>
                <span className="level__dots" aria-hidden="true">
                  {DIFFICULTIES.map((i) => (
                    <i key={i} className={i <= d ? 'on' : ''} />
                  ))}
                </span>
                <span className="level__name">
                  {DIFFICULTY_LABEL[d]}
                  <small>{levelNote(game.meta.id, d)}</small>
                </span>
                {best(d) && <em className="level__best">🏁 {recordText(best(d)!.result, true)}</em>}
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}
