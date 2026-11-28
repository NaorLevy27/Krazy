import type { GameMeta } from '@krazy/game-sdk';
import { Sheet } from './Sheet';

interface Props {
  open: boolean;
  meta: GameMeta;
  onClose(): void;
}

/** A game's rules: opened from "?" and shown once on the first play. The clock waits meanwhile. */
export function HowToSheet({ open, meta, onClose }: Props) {
  return (
    <Sheet open={open} onClose={onClose} label={`איך משחקים ${meta.name}`}>
      <div className="howto">
        <p className="howto__eyebrow">איך משחקים</p>
        <h2 className="howto__title">{meta.name}</h2>
        <ol className="howto__list">
          {meta.howTo.map((line, i) => (
            <li key={i} className="howto__item">
              <span className="howto__num">{i + 1}</span>
              <span>{line}</span>
            </li>
          ))}
        </ol>
        <p className="howto__note">טעות מוסיפה 10 שניות לזמן, ורמז מוסיף 30 ומוריד כוכבים.</p>
        <button className="k-btn k-btn--primary howto__go" onClick={onClose}>
          הבנתי, מתחילים
        </button>
      </div>
    </Sheet>
  );
}
