import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { CLUES, cluesOf, cluesShown, MAX_GUESSES, nachshir, nachshirEnglish, searchSongs, SONGS, songsIn, titleShape } from './index';

const emojiOnly = (s: string) => !/[\p{Script=Latin}\p{Script=Hebrew}]/u.test(s);

describe('song bank', () => {
  it('holds 276 songs: 104 in Hebrew and 172 in English', () => {
    expect(songsIn('he')).toHaveLength(104);
    expect(songsIn('en')).toHaveLength(172);
  });

  it('is well formed', () => {
    for (const s of SONGS) {
      expect([1, 2, 3], s.title).toContain(s.tier);
      expect(s.decade === null || (s.decade >= 1940 && s.decade <= 2020 && s.decade % 10 === 0), s.title).toBe(true);
      expect(['m', 'f', 'band', 'duo', 'pair'], s.title).toContain(s.kind);
      for (const f of [s.title, s.artist, s.style, s.emoji, s.theme]) expect(f.trim().length, s.title).toBeGreaterThan(0);
      // Emoji clues are emoji only: no letters that would spell the answer.
      expect(emojiOnly(s.emoji), s.title).toBe(true);
      expect(emojiOnly(s.theme), s.title).toBe(true);
      expect(s.emoji, s.title).not.toBe(s.theme);
      // Arrows follow the reading direction.
      expect(`${s.emoji}${s.theme}`.includes(s.lang === 'he' ? '➡️' : '⬅️'), s.title).toBe(false);
    }
  });

  it('never has the same song twice', () => {
    for (const lang of ['he', 'en'] as const) {
      const keys = songsIn(lang).map((s) => `${s.title}|${s.artist}`);
      expect(new Set(keys).size).toBe(keys.length);
      const titles = songsIn(lang).map((s) => s.title);
      expect(new Set(titles).size, 'two songs with one title would make a guess ambiguous').toBe(titles.length);
    }
  });

  it('has enough of each tier for every level', () => {
    for (const lang of ['he', 'en'] as const) for (const t of [1, 2, 3]) expect(songsIn(lang).filter((s) => s.tier === t).length, `${lang} tier ${t}`).toBeGreaterThanOrEqual(10);
  });
});

describe('clues', () => {
  it('give five clues, none of which names the song', () => {
    for (const s of SONGS) {
      const clues = cluesOf(s);
      expect(clues).toHaveLength(CLUES);
      const word = new RegExp(`(^|[^\\p{L}])${s.title.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'u');
      for (const c of clues.slice(0, 4)) expect(word.test(c.text.toLowerCase()), `${s.title}: ${c.text}`).toBe(false);
    }
  });

  it('draw the title as first letters and blanks', () => {
    expect(titleShape('Hotel California')).toBe('H____  C_________');
    expect(titleShape("Don't Stop Me Now")).toBe("D__'_  S___  M_  N__");
    expect(titleShape('ירושלים של זהב')).toBe('י______  ש_  ז__');
  });
});

describe('a round', () => {
  for (const game of [nachshir, nachshirEnglish]) {
    it(`${game.meta.id}: deals a song of its language at every level, the same for the same seed`, () => {
      for (const d of DIFFICULTIES) {
        const a = game.generate(createRng(`n:${d}`), d);
        expect(a).toEqual(game.generate(createRng(`n:${d}`), d));
        expect(SONGS.find((s) => s.id === a.answer)!.lang).toBe(a.lang);
      }
    });
  }

  it('opens a clue per miss, skip or hint, and ends after six guesses', () => {
    const p = nachshir.generate(createRng('x'), 3);
    const wrong = songsIn('he').filter((s) => s.id !== p.answer);
    let s = nachshir.createState(p);
    expect(cluesShown(p, s)).toBe(1);
    s = nachshir.applyMove(p, s, { kind: 'guess', id: wrong[0]!.id });
    expect(cluesShown(p, s)).toBe(2);
    s = nachshir.applyMove(p, s, { kind: 'skip' });
    expect(cluesShown(p, s)).toBe(3);
    s = nachshir.applyMove(p, s, { kind: 'hint' });
    expect(cluesShown(p, s)).toBe(4);
    // The same wrong song twice is ignored.
    expect(nachshir.applyMove(p, s, { kind: 'guess', id: wrong[0]!.id })).toBe(s);
    // A song of the other language is ignored.
    expect(nachshir.applyMove(p, s, { kind: 'guess', id: songsIn('en')[0]!.id })).toBe(s);
    for (let i = 1; s.guesses.length < MAX_GUESSES; i++) s = nachshir.applyMove(p, s, { kind: 'guess', id: wrong[i]!.id });
    expect(nachshir.isOver!(p, s)).toBe(true);
    expect(nachshir.isSolved(p, s)).toBe(false);
    expect(cluesShown(p, s)).toBe(CLUES);
  });

  it('is won by picking the song, and rates by guesses and hints together', () => {
    const p = nachshirEnglish.generate(createRng('y'), 2);
    const s = nachshirEnglish.applyMove(p, nachshirEnglish.createState(p), { kind: 'guess', id: p.answer });
    expect(nachshirEnglish.isSolved(p, s)).toBe(true);
    const r = nachshirEnglish.competition.result(p, s, 1000);
    expect(nachshirEnglish.competition.rate!(r).rating).toBe(3);
    expect(nachshirEnglish.competition.rate!({ ...r, attempts: 3, hintsUsed: 2 }).rating).toBe(1);
  });
});

describe('the guess box', () => {
  it('finds a song by the start of its title, then by artist, ignoring punctuation and case', () => {
    expect(searchSongs('en', 'dont stop', [])[0]!.title).toMatch(/^Don't Stop/);
    const adeles = songsIn('en').filter((s) => s.artist === 'Adele').length;
    expect(searchSongs('en', 'adele', []).map((s) => s.artist)).toEqual(Array(adeles).fill('Adele'));
    expect(searchSongs('he', 'ירושלים', [])[0]!.title).toBe('ירושלים של זהב');
    expect(searchSongs('he', 'הנחל', [])[0]!.title).toBe('שיר לשלום');
  });

  it('leaves out songs already guessed', () => {
    const adele = searchSongs('en', 'adele', []);
    expect(searchSongs('en', 'adele', [adele[0]!.id])).toHaveLength(adele.length - 1);
  });
});
