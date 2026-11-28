import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { byId, findCountry } from '@krazy/geo';
import { describe, expect, it } from 'vitest';
import { feedback, MAX_GUESSES, worldle } from './index';

describe('worldle', () => {
  it.each(DIFFICULTIES)('level %i picks a country with a silhouette', (d) => {
    const p = worldle.generate(createRng(`w${d}`), d);
    expect(byId.get(p.answer)!.shape.length).toBeGreaterThan(50);
  });

  it('points the right way and ends after six', () => {
    const p = { answer: findCountry('מצרים')!.id, difficulty: 1 as const };
    const f = feedback(p, findCountry('יוון')!.id);
    expect(f.km).toBeGreaterThan(800);
    expect(f.km).toBeLessThan(1600);
    expect(f.bearing).toBeGreaterThan(120);
    expect(f.bearing).toBeLessThan(200);
    let s = worldle.createState(p);
    for (const name of ['צרפת', 'ספרד', 'יפן', 'סין', 'הודו', 'קנדה', 'ברזיל']) s = worldle.applyMove(p, s, { kind: 'guess', id: findCountry(name)!.id });
    expect(s.guesses).toHaveLength(MAX_GUESSES);
    expect(worldle.isOver!(p, s)).toBe(true);
  });

  it('finds Hebrew names loosely', () => {
    expect(findCountry('ארצות הברית')?.en).toBe('United States of America');
    expect(findCountry('צכיה')?.en).toBe('Czechia');
    expect(findCountry('צ׳כיה')?.en).toBe('Czechia');
  });
});
