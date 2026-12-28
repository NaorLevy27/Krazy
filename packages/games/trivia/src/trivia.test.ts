import { createRng, DIFFICULTIES } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { PASS, QUESTIONS, ROUND, trivia } from './index';

describe('trivia bank', () => {
  it('has well-formed questions with four distinct answers', () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(150);
    for (const q of QUESTIONS) {
      expect([1, 2, 3, 4, 5]).toContain(q.tier);
      expect(q.text.length).toBeGreaterThan(5);
      expect(new Set([q.answer, ...q.wrong]).size, q.text).toBe(4);
      for (const a of [q.answer, ...q.wrong]) expect(a.trim().length, q.text).toBeGreaterThan(0);
    }
  });

  it('never asks the same question twice', () => {
    expect(new Set(QUESTIONS.map((q) => q.text)).size).toBe(QUESTIONS.length);
  });

  it('has enough of every level', () => {
    for (const t of [1, 2, 3, 4, 5]) expect(QUESTIONS.filter((q) => q.tier === t).length).toBeGreaterThanOrEqual(40);
  });
});

describe('trivia rounds', () => {
  it('deals ten different questions at every level, the same for the same seed', () => {
    for (const d of DIFFICULTIES) {
      const a = trivia.generate(createRng(`t:${d}`), d);
      const b = trivia.generate(createRng(`t:${d}`), d);
      expect(a.questions).toHaveLength(ROUND);
      expect(new Set(a.questions.map((q) => q.id)).size).toBe(ROUND);
      expect(a).toEqual(b);
      // Mostly of its own level, and never easier than the one below.
      expect(a.questions.filter((q) => q.tier === d).length).toBeGreaterThanOrEqual(8);
      expect(Math.min(...a.questions.map((q) => q.tier))).toBeGreaterThanOrEqual(Math.max(1, d - 1));
      for (const q of a.questions) expect(q.options[q.correct]).toBe(QUESTIONS[q.id]!.answer);
    }
  });

  it('wins with seven right, loses with six', () => {
    const p = trivia.generate(createRng('t:score'), 3);
    const play = (right: number) => p.questions.reduce((s, q, i) => trivia.applyMove(p, s, { kind: 'answer', choice: i < right ? q.correct : (q.correct + 1) % 4 }), trivia.createState(p));
    expect(trivia.isSolved(p, play(PASS))).toBe(true);
    expect(trivia.isOver!(p, play(PASS - 1))).toBe(true);
    expect(trivia.isSolved(p, play(PASS - 1))).toBe(false);
    expect(trivia.competition.result(p, play(10), 1000).score).toBe(10);
  });

  it('a hint takes away two wrong answers, never the right one, once per question', () => {
    const p = trivia.generate(createRng('t:hint'), 2);
    const s = trivia.applyMove(p, trivia.createState(p), { kind: 'hint' });
    const removed = s.removed[0]!;
    expect(removed).toHaveLength(2);
    expect(removed).not.toContain(p.questions[0]!.correct);
    expect(trivia.applyMove(p, s, { kind: 'hint' })).toBe(s);
    expect(trivia.applyMove(p, s, { kind: 'answer', choice: removed[0]! })).toBe(s);
  });
});
