import { describe, expect, it } from 'vitest';
import { lengthOf } from '../online/length';
import { raceFor } from './ghosts';
import { pickQuick, quickLine, startQuick } from './quick';

describe('the quick game', () => {
  it('is one short game alone, the same one until it is played, and then another', async () => {
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      const q = pickQuick(new Map(), 2);
      expect(lengthOf(q.game)).toBe('short');
      expect(pickQuick(new Map(), 2).game).toBe(q.game);
      expect(quickLine(q)).toContain('לבד');
      expect(quickLine(q)).not.toContain('בוט');
      expect(await startQuick(q)).toContain(`/play/${q.game}?`);
      expect(seen.slice(-3)).not.toContain(q.game);
      seen.push(q.game);
    }
  });
  it('races the ghost of one’s own record, where there is one', async () => {
    const q = { game: 'zip', d: 2 as const, ms: 41_000 };
    expect(quickLine(q)).toContain('שיא לשבור');
    await startQuick(q);
    expect(raceFor('zip', 2)).toMatchObject({ ms: 41_000, mine: true });
  });
});
