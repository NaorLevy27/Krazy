import { describe, expect, it } from 'vitest';
import { displayWord, LETTERS, normalize, wordleLexicon } from './index';

describe('lexicon', () => {
  it('normalizes final letters', () => {
    expect(normalize('שלום')).toBe('שלומ');
    expect(normalize('ארץ')).toBe('ארצ');
  });

  it('shows the last letter in final form', () => {
    expect(displayWord('שלומ')).toBe('שלום');
    expect(displayWord('ממתינ')).toBe('ממתין');
    // A hard P keeps its shape at the end; an ordinary one doesn't.
    expect([displayWord('קטשופ'), displayWord('טיפ'), displayWord('חורפ')]).toEqual(['קטשופ', 'טיפ', 'חורף']);
  });

  it('unpacks five-letter answers built only from regular letters', () => {
    const lex = wordleLexicon();
    expect(lex.answers.length).toBeGreaterThanOrEqual(2000);
    for (const w of lex.answers) {
      expect(w).toHaveLength(5);
      for (const ch of w) expect(LETTERS).toContain(ch);
    }
  });

  it('accepts common words in either final or regular spelling', () => {
    const lex = wordleLexicon();
    expect(lex.isValidGuess('עכשיו')).toBe(true);
    expect(lex.isValidGuess('אנשים')).toBe(true);
    expect(lex.isValidGuess('אנשימ')).toBe(true);
    expect(lex.isValidGuess('ששששש')).toBe(false);
  });
});
