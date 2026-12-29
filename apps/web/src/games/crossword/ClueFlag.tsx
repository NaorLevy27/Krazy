import type { Entry } from '@krazy/game-crossword';
import { useEffect, useRef, useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { sayError, useOnline } from '../../online/account';
import { reportClue, type Reason } from '../../online/measure';

const REASONS: readonly [Reason, string][] = [
  ['wrong', 'ההגדרה לא נכונה'],
  ['unclear', 'לא ברור מה מחפשים'],
  ['level', 'לא מתאימה לרמה הזאת'],
  ['other', 'משהו אחר'],
];

/** A press that stays: half a second, and the finger has not moved away. */
export function useHold(then: () => void) {
  const timer = useRef(0);
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);
  return {
    onPointerDown: () => (stop(), (timer.current = window.setTimeout(then, 500))),
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
  };
}

/** Something is off with a clue: what, in one tap. */
export function ClueReport({ entry: on, onClose }: { entry: Entry | null; onClose(): void }) {
  const { session } = useOnline();
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => setNote(null), [on]);
  if (!session) return null;
  const send = (reason: Reason) =>
    void reportClue(on!, reason).then(
      () => setNote('תודה, ההגדרה נרשמה לבדיקה'),
      (e: unknown) => setNote(sayError(e)),
    );
  return (
      <Sheet open={on !== null} onClose={onClose} label="הגדרה בעייתית">
        {on && (
          <div className="cw__report">
            <h2 className="levels__title">הגדרה בעייתית?</h2>
            <p className="levels__sub">״{on.short}״</p>
            {note ? (
              <>
                <p role="status">{note}</p>
                <button className="k-btn k-btn--primary" onClick={onClose}>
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
  );
}
