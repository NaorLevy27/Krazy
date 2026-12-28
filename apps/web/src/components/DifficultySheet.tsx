import { DIFFICULTIES, type AnyGameModule, type Difficulty } from '@krazy/game-sdk';
import { DIFFICULTY_LABEL } from '../app/labels';
import { levelNote } from '../app/levelNotes';
import { Sheet } from './Sheet';

interface Props {
  game: AnyGameModule | null;
  onPick(difficulty: Difficulty): void;
  /** For once-a-day games: open today's puzzle. */
  onDaily?(): void;
  /** Open the game's stage map. */
  onStages?(): void;
  onClose(): void;
}

export function DifficultySheet({ game, onPick, onDaily, onStages, onClose }: Props) {
  return (
    <Sheet open={game !== null} onClose={onClose} label="בחירת רמה">
      {game && (
        <div className="levels">
          <h2 className="levels__title">{game.meta.name}</h2>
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
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}
