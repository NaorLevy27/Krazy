import type { Entry } from '@krazy/game-crossword';
import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { sayError, useOnline } from '../../online/account';
import { reportClue, type Reason } from '../../online/measure';

const REASONS: readonly [Reason, string][] = [
  ['wrong', 'ההגדרה לא נכונה'],
  ['unclear', 'לא ברור מה מחפשים'],
  ['level', 'לא מתאימה לרמה הזאת'],
  ['other', 'משהו אחר'],
];

/** A small flag beside the clue: something is off with it. */
export function ClueFlag({ entry }: { entry: Entry }) {
  const { session } = useOnline();
  // The clue it was opened on stays, whatever the cursor does behind it.
  const [on, setOn] = useState<Entry | null>(null);
  const [note, setNote] = useState<string | null>(null);
  if (!session) return null;
  const send = (reason: Reason) =>
    void reportClue(on!, reason).then(
      () => setNote('תודה, ההגדרה נרשמה לבדיקה'),
      (e: unknown) => setNote(sayError(e)),
    );
  return (
    <>
      <button className="cw__flag" onClick={() => (setNote(null), setOn(entry))} aria-label="הגדרה בעייתית">
        ⚑
      </button>
      <Sheet open={on !== null} onClose={() => setOn(null)} label="הגדרה בעייתית">
        {on && (
          <div className="cw__report">
            <h2 className="levels__title">הגדרה בעייתית?</h2>
            <p className="levels__sub">״{on.short}״</p>
            {note ? (
              <>
                <p role="status">{note}</p>
                <button className="k-btn k-btn--primary" onClick={() => setOn(null)}>
                  להמשיך
                </button>
              </>
            ) : (
              REASONS.map(([id, text]) => (
                <button key={id} className="k-btn k-btn--secondary" onClick={() => send(id)}>
                  {text}
                </button>
              ))
            )}
          </div>
        )}
      </Sheet>
    </>
  );
}
