import { DIFFICULTIES, type AnyGameModule, type Difficulty } from '@krazy/game-sdk';
import { DIFFICULTY_LABEL } from '../app/labels';
import { Sheet } from './Sheet';

interface Props {
  game: AnyGameModule | null;
  onPick(difficulty: Difficulty): void;
  /** For once-a-day games: open today's puzzle. */
  onDaily?(): void;
  onClose(): void;
}

export function DifficultySheet({ game, onPick, onDaily, onClose }: Props) {
  return (
    <Sheet open={game !== null} onClose={onClose} label="בחירת רמה">
      {game && (
        <div className="levels">
          <h2 className="levels__title">{game.meta.name}</h2>
          {game.meta.daily && onDaily && (
            <button className="k-btn k-btn--primary levels__daily" onClick={onDaily}>
              האתגר של היום
            </button>
          )}
          <p className="levels__sub">{game.meta.daily ? 'או סתם לשחק, באיזו רמה?' : 'באיזו רמה?'}</p>
          <div className="levels__list">
            {DIFFICULTIES.map((d) => (
              <button key={d} className="level" onClick={() => onPick(d)}>
                <span className="level__dots" aria-hidden="true">
                  {DIFFICULTIES.map((i) => (
                    <i key={i} className={i <= d ? 'on' : ''} />
                  ))}
                </span>
                <span className="level__name">{DIFFICULTY_LABEL[d]}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}
