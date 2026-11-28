export type Mark = 'correct' | 'present' | 'absent';

/** Wordle-style scoring with correct handling of repeated symbols. Works on any string. */
export function markGuess(guess: string, answer: string): Mark[] {
  const g = [...guess], a = [...answer];
  const marks: Mark[] = new Array<Mark>(g.length).fill('absent');
  const left = new Map<string, number>();
  for (let i = 0; i < a.length; i++) {
    if (g[i] === a[i]) marks[i] = 'correct';
    else left.set(a[i]!, (left.get(a[i]!) ?? 0) + 1);
  }
  for (let i = 0; i < g.length; i++) {
    if (marks[i] === 'correct') continue;
    const n = left.get(g[i]!) ?? 0;
    if (n > 0) {
      marks[i] = 'present';
      left.set(g[i]!, n - 1);
    }
  }
  return marks;
}

const RANK: Record<Mark, number> = { absent: 0, present: 1, correct: 2 };

/** Best-known mark per symbol, for colouring a keyboard. */
export function keyMarks(guesses: readonly string[], marks: readonly (readonly Mark[])[]): Map<string, Mark> {
  const out = new Map<string, Mark>();
  guesses.forEach((g, row) =>
    [...g].forEach((ch, i) => {
      const m = marks[row]![i]!;
      const prev = out.get(ch);
      if (!prev || RANK[m] > RANK[prev]) out.set(ch, m);
    }),
  );
  return out;
}
