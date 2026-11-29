import { describe, expect, it } from 'vitest';
import { COLLECTIONS, collectionStatus } from './collections';
import { itemById } from './world';
import { FURNITURE } from './home';
import { WEAR } from './avatar';

describe('collections', () => {
  it('only asks for things that exist', () => {
    for (const col of COLLECTIONS)
      for (const p of col.pieces) {
        const ok = p.id.startsWith('plush:') ? true : p.id.startsWith('furn:') ? FURNITURE.some((f) => `furn:${f.id}` === p.id) : p.id.startsWith('wear:') ? WEAR.some((w) => `wear:${w.id}` === p.id) : !!itemById(p.id);
        expect(ok, p.id).toBe(true);
      }
  });

  it('is done once every piece is owned, and claimed once', () => {
    const beach = COLLECTIONS.find((c) => c.id === 'beach')!;
    const owned = new Set(beach.pieces.map((p) => p.id));
    const st = collectionStatus(owned, new Set(['col:beach'])).find((s) => s.collection.id === 'beach')!;
    expect(st.done).toBe(true);
    expect(st.claimed).toBe(true);
  });
});
