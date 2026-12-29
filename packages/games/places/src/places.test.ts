import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { fits, HEADINGS, isKnown, places, wordsFor, type PlacesState } from './index';

describe('ארץ עיר alone', () => {
  it('every letter it deals has enough headings with a known word, and the hint finishes it', () => {
    for (const d of DIFFICULTIES)
      for (let i = 0; i < 40; i++) {
        const p = places.generate(createRng(`p:${d}:${i}`), d);
        expect(HEADINGS.filter((h) => wordsFor(h.id, p.letter).length >= 1).length).toBe(6);
        let s: PlacesState = places.createState(p);
        for (let n = 0; n < p.goal; n++) s = places.applyMove(p, s, places.hint!(p, s)!);
        expect(places.isSolved(p, s)).toBe(true);
        for (const h of HEADINGS) if (s.right[h.id]) expect(fits(s.right[h.id], p.letter) && isKnown(h.id, s.right[h.id]!)).toBe(true);
      }
  });
  it('takes a known word, refuses a wrong letter as a mistake, and an unknown word without one', () => {
    const p = { letter: 'א', goal: 4, difficulty: 1 } as const;
    let s = places.createState(p);
    s = places.applyMove(p, s, { kind: 'word', heading: 'land', text: 'איטליה' });
    expect(s.right.land).toBe('איטליה');
    s = places.applyMove(p, s, { kind: 'word', heading: 'city', text: 'חיפה' });
    expect(s).toMatchObject({ mistakes: 1, no: { city: 'חיפה' } });
    s = places.applyMove(p, s, { kind: 'word', heading: 'city', text: 'אבגדהוז' });
    expect(s.mistakes).toBe(1);
    expect(s.right.city).toBeUndefined();
    expect(places.applyMove(p, s, { kind: 'word', heading: 'city', text: 'אבגדהוז' })).toBe(s);
  });
});
