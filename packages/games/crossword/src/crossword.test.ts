import { readFileSync } from 'node:fs';
import { createRng, DIFFICULTIES, setDealSeed } from '@krazy/game-sdk';
import { describe, expect, it } from 'vitest';
import { crossword, editorial, lockedCells, mixError, puzzleProblems, subjectSpread, type CrosswordPuzzle } from './index';
import { clueProblems, curated, HEAVY, cluesByAnswer, contentProblems, isReligious, meanOf, MIX_BY_LEVEL, parseBank, targetMix, TIERS, type Clue } from './editorial';
import { allWords } from './arrow';
import { LIBRARY } from './library';

describe('crossword', () => {
  it.each(DIFFICULTIES)('level %i: a connected grid where every run of letters is a real entry', (d) => {
    for (let i = 0; i < 8; i++) {
      const p = crossword.generate(createRng(`cw-${d}-${i}`), d);
      expect(p.entries.length).toBeGreaterThanOrEqual(4 + d);
      for (const e of p.entries) expect(e.cells.map((c) => p.solution[c]).join('')).toBe(e.answer);
      // Every maximal horizontal and vertical run of 2+ letters must be one of the entries.
      const runs: string[] = [];
      const scan = (cells: number[]) => {
        let run: number[] = [];
        for (const c of [...cells, -1]) {
          if (c >= 0 && p.solution[c]) run.push(c);
          else {
            if (run.length > 1) runs.push(run.join(','));
            run = [];
          }
        }
      };
      for (let r = 0; r < p.rows; r++) scan(Array.from({ length: p.cols }, (_, c) => r * p.cols + c));
      for (let c = 0; c < p.cols; c++) scan(Array.from({ length: p.rows }, (_, r) => r * p.cols + c));
      expect(new Set(runs)).toEqual(new Set(p.entries.map((e) => e.cells.join(','))));
    }
  });

  it('every clue square is free and touches the start of its answer', () => {
    for (let i = 0; i < 12; i++) {
      const p = crossword.generate(createRng(`clue-${i}`), 4);
      for (const e of p.entries) {
        expect(p.solution[e.clueCell]).toBe('');
        const [r0, c0] = [Math.floor(e.clueCell / p.cols), e.clueCell % p.cols];
        const [r1, c1] = [Math.floor(e.cells[0]! / p.cols), e.cells[0]! % p.cols];
        expect(Math.abs(r0 - r1) + Math.abs(c0 - c1)).toBe(1);
      }
      for (const c of p.clueCells) expect(c.entries.length).toBeLessThanOrEqual(2);
    }
  });

  it('fills the whole board: letters and clue squares only', () => {
    for (const d of DIFFICULTIES) {
      const p = crossword.generate(createRng(`dense${d}`), d);
      const letters = p.solution.filter(Boolean).length;
      expect(letters + p.clueCells.length).toBe(p.rows * p.cols);
      expect(letters / (p.rows * p.cols)).toBeGreaterThan(0.55);
    }
  });

  it('checks a word only once it is written in full', () => {
    const p = crossword.generate(createRng('solve'), 2);
    const e = p.entries.find((x) => x.cells.length >= 3)!;
    const other = (ch: string) => (ch === 'א' ? 'ב' : 'א');
    let s = crossword.createState(p);
    const [first, ...rest] = e.cells;
    s = crossword.applyMove(p, s, {
      kind: 'type',
      cell: first!,
      letter: other(p.solution[first!]!),
    });
    expect(s.wrong).toEqual([]);
    expect(s.mistakes).toBe(0);
    for (const c of rest)
      s = crossword.applyMove(p, s, {
        kind: 'type',
        cell: c,
        letter: p.solution[c]!,
      });
    // The whole word is marked, not the one letter that's off (that would give it away),
    // except squares a finished crossing word has already confirmed.
    const locked = lockedCells(p, s);
    expect([...s.wrong].sort()).toEqual(e.cells.filter((c) => !locked.has(c)).sort());
    expect(s.wrong).toContain(first);
    expect(s.mistakes).toBe(1);
    expect(s.done).not.toContain(p.entries.indexOf(e));
    s = crossword.applyMove(p, s, {
      kind: 'type',
      cell: first!,
      letter: p.solution[first!]!,
    });
    expect(s.wrong).toEqual([]);
    expect(s.done).toContain(p.entries.indexOf(e));
  });

  it('locks a finished word and a hint letter', () => {
    const p = crossword.generate(createRng('lock'), 2);
    const e = p.entries[0]!;
    let s = crossword.createState(p);
    for (const c of e.cells)
      s = crossword.applyMove(p, s, {
        kind: 'type',
        cell: c,
        letter: p.solution[c]!,
      });
    const c0 = e.cells[0]!;
    expect(crossword.applyMove(p, s, { kind: 'clear', cell: c0 })).toBe(s);
    expect(crossword.applyMove(p, s, { kind: 'type', cell: c0, letter: 'ת' })).toBe(s);
    const free = p.solution.findIndex((ch, i) => ch && !lockedCells(p, s).has(i));
    s = crossword.applyMove(p, s, { kind: 'reveal', cell: free });
    expect(s.letters[free]).toBe(p.solution[free]);
    expect(crossword.applyMove(p, s, { kind: 'clear', cell: free })).toBe(s);
  });

  it('a guess on a locked square is checked at once', () => {
    const p = crossword.generate(createRng('guess'), 2);
    const cell = p.entries[0]!.cells[0]!;
    let s = crossword.createState(p);
    s = crossword.applyMove(p, s, { kind: 'guess', cell, letter: p.solution[cell] === 'א' ? 'ב' : 'א' });
    expect(s.wrong).toEqual([cell]);
    expect(s.mistakes).toBe(1);
    s = crossword.applyMove(p, s, { kind: 'guess', cell, letter: p.solution[cell]! });
    expect(s.wrong).toEqual([]);
    expect(s.mistakes).toBe(1);
    expect(lockedCells(p, s).has(cell)).toBe(true);
    expect(crossword.applyMove(p, s, { kind: 'clear', cell })).toBe(s);
  });

  it('hints solve the whole grid', () => {
    const p = crossword.generate(createRng('solve'), 2);
    let s = crossword.createState(p);
    for (let m = crossword.hint!(p, s); m; m = crossword.hint!(p, s)) s = crossword.applyMove(p, s, m);
    expect(crossword.isSolved(p, s)).toBe(true);
    expect(s.done!.length).toBe(p.entries.length);
  });

  it('accepts the other spelling of an answer that has two', () => {
    const p = { rows: 1, cols: 8, difficulty: 3, solution: ['', ...'נייטרונ'], clueCells: [{ cell: 0, entries: [0] }], entries: [{ number: 1, dir: 'across', cells: [1, 2, 3, 4, 5, 6, 7], answer: 'נייטרונ', clue: 'x', short: 'x', clueCell: 0, arrow: 'w' }] } as never;
    let s = crossword.createState(p);
    [...'ניוטרון'].forEach((letter, i) => (s = crossword.applyMove(p, s, { kind: 'type', cell: i + 1, letter })));
    expect(crossword.isSolved(p, s)).toBe(true);
    expect(s.mistakes).toBe(0);
    let g = crossword.createState(p);
    [...'ניוטרון'].forEach((letter, i) => (g = crossword.applyMove(p, g, { kind: 'guess', cell: i + 1, letter })));
    expect(crossword.isSolved(p, g) && g.mistakes === 0).toBe(true);
  });
  it('accepts a final letter for its regular form', () => {
    const p = crossword.generate(createRng('final'), 3);
    const cell = p.solution.findIndex((ch) => 'כמנפצ'.includes(ch) && ch !== '');
    if (cell < 0) return;
    const finals: Record<string, string> = {
      כ: 'ך',
      מ: 'ם',
      נ: 'ן',
      פ: 'ף',
      צ: 'ץ',
    };
    const s = crossword.applyMove(p, crossword.createState(p), {
      kind: 'type',
      cell,
      letter: finals[p.solution[cell]!]!,
    });
    expect(s.letters[cell]).toBe(p.solution[cell]);
  });
});

describe('variants', () => {
  it('the English grid uses only English clues', async () => {
    const { englishCrossword } = await import('./index');
    const { ENGLISH } = await import('./english');
    const { ENGLISH_MORE } = await import('./english2');
    const { ENGLISH_EXTRA } = await import('./english3');
    const english = new Set([...Object.values(ENGLISH), ...Object.values(ENGLISH_MORE), ...Object.values(ENGLISH_EXTRA)]);
    for (const d of [1, 3, 5] as const) {
      const b = englishCrossword.generate(createRng(`en${d}`), d);
      expect(b.entries.every((e) => english.has(e.clue))).toBe(true);
      expect(b.entries.length).toBeGreaterThan(8);
    }
  });
});

describe('editorial engine', () => {
  it('every clue in the bank passes the quality gate', () => {
    const { clues, rejected } = editorial();
    expect(rejected).toEqual([]);
    expect(clues.length).toBeGreaterThan(1000);
  });

  it("puzzles are full, follow the level's mix, pass validation and spread across subjects", () => {
    for (const d of DIFFICULTIES) {
      for (let i = 0; i < 6; i++) {
        const p = crossword.generate(createRng(`mix${d}-${i}`), d);
        expect(puzzleProblems(p)).toEqual([]);
        expect(p.entries.every((e) => e.tier && e.subject)).toBe(true);
        expect(
          mixError(
            p.entries.map((e) => e.tier!),
            d,
          ),
        ).toBeLessThanOrEqual(d >= 4 ? 30 : 10);
        const spread = subjectSpread(p.entries.map((e) => ({ subject: e.subject! }) as never));
        expect(spread.count).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('every level is harder than the one below it, and מאתגר already makes you think', () => {
    const stats = (d: 1 | 2 | 3 | 4 | 5) => {
      let sum = 0,
        hard = 0,
        all = 0;
      for (let i = 0; i < 120; i++) {
        const p = crossword.generate(createRng(`lvl${d}-${i}`), d);
        for (const e of p.entries) {
          sum += e.tier!;
          if (e.tier! >= 4) hard++;
          all++;
        }
      }
      return { mean: sum / all, hard: hard / all };
    };
    const levels = ([1, 2, 3, 4, 5] as const).map(stats);
    for (let k = 1; k < levels.length; k++) expect(levels[k]!.mean).toBeGreaterThan(levels[k - 1]!.mean + 0.1);
    expect(levels[1]!.hard).toBe(0);
    expect(levels[4]!.hard).toBeGreaterThan(0.2);
  });

  it('ratings run from 1 to 5, and the level mix adds up', () => {
    expect(clueProblems({ written: 'חיפה', clue: 'עיר הכרמל', tier: '6', subject: 'il' })).toContain('rating must be 1 to 5, not 6');
    expect(clueProblems({ written: 'חיפה', clue: 'עיר הכרמל', tier: 'E', subject: 'il' }).length).toBe(1);
    for (const d of DIFFICULTIES) {
      const want = targetMix(40, d);
      expect(Object.values(want).reduce((a, b) => a + b, 0)).toBe(40);
      expect(Math.abs(TIERS.reduce((s, t) => s + t * want[t], 0) / 40 - meanOf(MIX_BY_LEVEL[d]))).toBeLessThan(0.05);
    }
    // A rating one step off costs one; four steps off costs four.
    expect(mixError([1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 1)).toBeGreaterThan(0);
    expect(mixError([5, 5, 5, 5, 5, 5, 5, 5, 5, 5], 1)).toBeGreaterThan(mixError([3, 3, 3, 3, 3, 3, 3, 3, 3, 3], 1));
  });

  it('the clue in the grid is the clue in the bar', () => {
    const p = crossword.generate(createRng('same'), 3);
    expect(p.entries.every((e) => e.short === e.clue)).toBe(true);
  });

  it('consecutive stages never share a grid, and a retry gets another one', () => {
    for (const d of DIFFICULTIES) {
      const first = (d - 1) * 30 + 1;
      const grid = (seed: string) => {
        setDealSeed(seed);
        const p = crossword.generate(createRng(seed), d);
        setDealSeed('');
        return p.entries.map((e) => e.answer).sort().join();
      };
      const seen = Array.from({ length: 30 }, (_, i) => grid(`stage:crossword:${first + i}`));
      expect(new Set(seen).size).toBe(seen.length);
      expect(grid(`stage:crossword:${first}~1`)).not.toBe(seen[0]);
      expect(grid(`stage:crossword:${first}`)).toBe(seen[0]);
    }
  });

  it('speaks today’s Hebrew: hardly any clue leans on the Bible, none on the easy levels', () => {
    for (const d of DIFFICULTIES)
      for (let i = 0; i < 8; i++) {
        const p = crossword.generate(createRng(`modern${d}-${i}`), d);
        const old = p.entries.filter((e) => e.subject === 'bible' || e.subject === 'jewish').length;
        expect(old).toBeLessThanOrEqual(d < 3 ? 0 : 3);
      }
  });

  it('a square with two clues lists them in the order their arrows leave it', () => {
    const p = crossword.generate(createRng('order'), 4);
    const rank = { nw: 0, w: 1, es: 2, ws: 3, sw: 4, s: 5 };
    for (const c of p.clueCells) if (c.entries.length === 2) expect(rank[p.entries[c.entries[0]!]!.arrow]).toBeLessThanOrEqual(rank[p.entries[c.entries[1]!]!.arrow]);
  });
});

describe('a board that was begun before the clues were rewritten', () => {
  it('takes the clues of today, keeps the rest as it was, and gives everyone the same', () => {
    const p = crossword.generate(createRng('old'), 3), old = { ...p, entries: p.entries.map((e, i) => (i % 2 ? { ...e, clue: 'ירוק, ועם שכבות כמו בצל', short: 'ירוק, ועם שכבות כמו בצל' } : e)) };
    const a = crossword.deserializePuzzle(JSON.stringify(old)), b = crossword.deserializePuzzle(JSON.stringify(old));
    expect(a).toEqual(b);
    a.entries.forEach((e, i) => {
      expect(cluesByAnswer().get(e.answer)!.map((c) => c.clue)).toContain(e.clue);
      expect(e.short).toBe(e.clue);
      if (i % 2 === 0) expect(e).toEqual(p.entries[i]);
    });
    expect({ ...a, entries: [] }).toEqual({ ...p, entries: [] });
    expect(crossword.deserializePuzzle(JSON.stringify(p))).toEqual(p);
  });
});

describe('the curated clues', () => {
  it('cover every answer in a board, pass the gate, and leave a choice', () => {
    const every = cluesByAnswer(), all = new Map([...new Set(LIBRARY.mixed['10x10']!.grids.flatMap((g) => g.map(([w]) => w)))].map((w) => [w, every.get(w) ?? []] as const));
    for (const g of LIBRARY.mixed['10x10']!.grids) for (const [w] of g) expect(all.get(w)?.length, w).toBeGreaterThan(0);
    const bad = [...all.values()].flat().flatMap((c) => clueProblems({ ...c, tier: String(c.tier) }).map((p) => `${c.written}: ${c.clue} (${p})`));
    expect(bad).toEqual([]);
    for (const [w, l] of all) expect(l.length, w).toBeGreaterThanOrEqual(2), expect(new Set(l.map((c) => c.clue)).size, w).toBe(l.length);
    // Nothing is left of the counting of letters, or of clues that ask to be guessed.
    expect([...all.values()].flat().filter((c) => c.clue.includes('בגימטריה') && c.tier > 2).map((c) => c.clue)).toEqual([]);
  });
});

describe('clues that lean on the Bible', () => {
  const held = (clue: string) => isReligious({ clue, subject: 'gen' } as Clue);
  it('are told by whole words, never by a piece of one', () => {
    for (const c of ['ממרח פירות', 'עיר האורות', 'שורות ועמודות', 'דוד שמש יושב עליו', 'מיילל בלילה במדבר', 'הסופר יעקב', 'מחבר דברים', 'הכוח שהקים יצחק שדה', 'זוחל נהרות']) expect(held(c), c).toBe(false);
    for (const c of ['כעס, בלשון המקרא', 'רכוש, בספר משלי', 'ים בגבול הארץ, בבמדבר', 'חרוצה ממשלי', 'שבחו, בתהילים', 'חכם משנה', 'של הגויים, בישעיהו', 'עץ שנטע אברהם', 'חבצלתו בשיר השירים', 'עמוד בגמרא']) expect(held(c), c).toBe(true);
  });
  it('no ready-made grid is shut out for want of a plain clue', () => {
    const by = cluesByAnswer();
    const shut = Object.values(LIBRARY.mixed).flatMap((l) => l.grids).filter((g) => !g.every(([w]) => by.get(w)?.some((c) => c.tier <= 3 && !isReligious(c))));
    expect(shut).toHaveLength(0);
  });
});

describe('clue quality gate', () => {
  it('every clue in the banks passes the gate', () => {
    expect(editorial().rejected).toEqual([]);
  });

  it('every answer in a ready-made grid still has a clue', () => {
    const hebrew = cluesByAnswer();
    const english = new Set(allWords().filter((w) => w.english).map((w) => w.word));
    for (const [mode, libs] of Object.entries(LIBRARY))
      for (const lib of Object.values(libs))
        for (const g of lib.grids) for (const w of g) expect(mode === 'english' ? english.has(w[0]) : hebrew.has(w[0]), `${mode} ${w[0]}`).toBe(true);
  });

  it('one clue text leads to one answer', () => {
    const answers = new Map<string, Set<string>>();
    for (const c of editorial().clues) answers.set(c.clue, new Set([...(answers.get(c.clue) ?? []), c.answer]));
    const shared = [...answers].filter(([, a]) => a.size > 1).map(([t]) => t);
    expect(shared).toEqual([]);
  });

  it('a clue written to the new standard records its kind, check and source', () => {
    const ok = { clue: 'עירו של חניבעל', tier: 3, kind: 'fact', status: 'verified', source: 'wd:Q36456' };
    expect(contentProblems(ok)).toEqual([]);
    expect(contentProblems({ ...ok, status: 'editorial' })).toContain('a fact must be verified');
    expect(contentProblems({ ...ok, source: undefined })).toContain('verified without a source');
    expect(contentProblems({ ...ok, clue: 'ההר הגבוה בעולם', kind: 'def', status: 'editorial', source: undefined })).toContain('a record claim ("the highest") needs a source');
    expect(contentProblems({ ...ok, clue: 'נער, בלשון גבוהה', kind: 'syn', status: 'editorial', source: undefined })).toEqual([]);
    expect(contentProblems({ ...ok, tier: 4 })).toContain('rating 4 or 5 needs a reason');
    expect(contentProblems({ ...ok, tier: 5, kind: 'gem', reason: 'x' })).toContain('rating 5 must rest on knowledge, not a trick alone');
    expect(contentProblems({ ...ok, status: 'unverified' }).length).toBeGreaterThan(0);
  });

  it('old three-field lines still read as before', () => {
    const { clues, rejected } = parseBank('# il\nחיפה|עיר הכרמל|1');
    expect(rejected).toEqual([]);
    expect(clues[0]).toMatchObject({ answer: 'חיפה', clue: 'עיר הכרמל', tier: 1, subject: 'il', status: 'legacy', kind: 'legacy' });
  });

  it('an answer of two words is one run of letters, with its word lengths kept for the bar', () => {
    const { clues, rejected } = parseBank('# lit\nדון קישוט|האביר מלמנצ׳ה|3|fact|verified|wp:דון קישוט|');
    expect(rejected).toEqual([]);
    expect(clues[0]).toMatchObject({ answer: 'דונקישוט', written: 'דון קישוט', parts: [3, 5] });
    expect(parseBank('# lit\nדון  קישוט|האביר מלמנצ׳ה|3').rejected.length).toBe(1);
  });
});

describe('what the 10x10 shelf promises', () => {
  const plain = (w: string) => w.replace(/[ךםןףץ]/g, (c) => ({ ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' })[c]!);
  const mixed = LIBRARY.mixed['10x10']!.grids.map((g) => g.map(([w]) => w));

  it('every level has thirty grids of its own, in both kinds', () => {
    for (const kind of ['mixed', 'english'] as const) expect(LIBRARY[kind]['10x10']!.grids.length).toBeGreaterThanOrEqual(150);
  });

  it('the first level has grids of its own, with no names and nothing one has to have studied', () => {
    const lib = LIBRARY.mixed['10x10']!, names = new Set(readFileSync(new URL('../scripts/names.txt', import.meta.url), 'utf8').split('\n').filter((l) => !l.startsWith('#')).flatMap((l) => l.trim().split(/\s+/)).map(plain));
    expect(lib.first).toBe(30);
    const met = lib.grids.slice(0, lib.first).flatMap((g) => g.map(([w]) => w)).filter((w) => names.has(w));
    expect([...new Set(met)]).toEqual([]);
    for (let i = 1; i <= 30; i++) for (const e of crossword.generate(createRng(`light:${i}`), 1).entries) expect(HEAVY.has(e.clue), e.clue).toBe(false);
  });

  it('every answer in a board has three clues at least, and no board has an answer twice', () => {
    const by = cluesByAnswer(), few = new Set<string>();
    for (const g of mixed) {
      expect(new Set(g).size).toBe(g.length);
      for (const w of g) if ((by.get(w)?.length ?? 0) < 3) few.add(w);
    }
    expect([...few]).toEqual([]);
  });

  it('no grid holds two answers of nearly the same meaning', () => {
    const groups = readFileSync(new URL('../scripts/close.txt', import.meta.url), 'utf8').split('\n').map((l) => l.trim().split(/\s+/).map(plain)).filter((g) => g.length > 1);
    expect(groups.length).toBeGreaterThan(100);
    const bad: string[] = [];
    for (const g of mixed) for (const group of groups) {
      const met = [...new Set(g.filter((w) => group.includes(w)))];
      if (met.length > 1) bad.push(met.join('+'));
    }
    expect(bad).toEqual([]);
  });

  it('two-letter answers stay under 22%, and a grid holds at most three names', () => {
    const all = mixed.flat();
    expect(all.filter((w) => w.length === 2).length / all.length).toBeLessThan(0.22);
    const by = cluesByAnswer();
    const isName = (w: string) => by.get(w)!.filter((c) => !isReligious(c)).every((c) => ['world', 'il', 'myth'].includes(c.subject));
    for (const g of mixed) expect(g.filter(isName).length).toBeLessThanOrEqual(3);
  });

  it('over a level’s stages a clue comes up less than twice on average, and the top level is hard', () => {
    for (const d of DIFFICULTIES) {
      const seen = new Map<string, number>();
      const tiers: number[] = [];
      for (let i = 1; i <= 30; i++) {
        const seed = `stage:crossword:${(d - 1) * 30 + i}`;
        setDealSeed(seed);
        for (const e of crossword.generate(createRng(seed), d).entries) {
          seen.set(`${e.answer}|${e.clue}`, (seen.get(`${e.answer}|${e.clue}`) ?? 0) + 1);
          tiers.push(e.tier!);
        }
      }
      setDealSeed('');
      expect(tiers.length / seen.size, `level ${d}`).toBeLessThan(1.7);
      expect(Math.max(...seen.values()), `level ${d}`).toBeLessThanOrEqual(8);
      if (d === 5) {
        expect(tiers.filter((t) => t === 1).length / tiers.length).toBeLessThan(0.08);
        expect(tiers.filter((t) => t >= 4).length / tiers.length).toBeGreaterThan(0.2);
      }
    }
  });

  it('an answer has one spelling, and its clue doesn’t repeat it', () => {
    const answers = new Set(cluesByAnswer().keys());
    for (const w of ['עוגיה', 'עגבניה', 'מטריה', 'פינגוינ', 'לוויתנ', 'חניה']) expect(answers.has(w), w).toBe(false);
    const inside = editorial().clues.filter((c) => c.answer.length > 2 && plain(c.clue).split(/[\s,־״"׳'()]+/).includes(c.answer) && !/ר״ת|בקיצור/.test(c.clue));
    expect(inside.map((c) => `${c.answer}: ${c.clue}`)).toEqual([]);
  });

  it('stages in a row hardly share an answer, and almost never a clue', () => {
    let words = 0, clues = 0, stages = 0;
    for (const d of [1, 2, 3, 4, 5] as const) {
      let prev: CrosswordPuzzle | null = null;
      for (let i = 0; i < 30; i++) {
        const seed = `stage:crossword:${(d - 1) * 30 + i + 1}`;
        setDealSeed(seed);
        const p = crossword.generate(createRng(seed), d);
        if (prev) {
          const was = new Set(prev.entries.map((e) => e.answer)), said = new Set(prev.entries.map((e) => e.short));
          const shared = p.entries.filter((e) => e.answer.length > 2 && was.has(e.answer)).length;
          expect(shared).toBeLessThanOrEqual(4);
          (words += shared), (clues += p.entries.filter((e) => said.has(e.short)).length), stages++;
        }
        prev = p;
      }
    }
    setDealSeed('');
    expect(words / stages).toBeLessThan(0.75);
    expect(clues / stages).toBeLessThan(0.12);
  });
});

describe('clues that define', () => {
  it('no board is given an example, a riddle or a star by first name in place of a definition', async () => {
    const { defines } = await import('./editorial/dropped');
    const bad: string[] = [];
    for (const g of LIBRARY.mixed['10x10']!.grids) for (const [w] of g) for (const c of cluesByAnswer().get(w)!) if (!defines(c.written, c.clue)) bad.push(`${w}: ${c.clue}`);
    expect([...new Set(bad)]).toEqual([]);
  });
});
