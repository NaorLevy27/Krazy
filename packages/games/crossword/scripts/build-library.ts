/*
 * Builds the arrowword grid library: full fills (every square a letter or a clue) found offline,
 * because a dense fill takes seconds of search. Clues are chosen at play time, per level.
 *   tsx scripts/build-library.ts <rows> <cols> <count> [mode] [minutes]
 * Appends to src/library/<mode>-<rows>x<cols>.json, so it can be run again to grow the library.
 */
import { createRng } from '@krazy/game-sdk';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { allWords } from '../src/arrow';
import { friendlyAnswers } from '../src/editorial';
import { buildTrie, fillGrid } from '../src/fill';

const [rows, cols, count, mode = 'mixed', minutes = '9'] = process.argv.slice(2);
const R = Number(rows), C = Number(cols), N = Number(count);
const file = new URL(`../src/library/${mode}-${R}x${C}.json`, import.meta.url);
const lib: { rows: number; cols: number; grids: (string | number)[][][] } = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { rows: R, cols: C, grids: [] };
const words = mode === 'english' ? allWords().filter((w) => w.english).map((w) => w.word) : [...friendlyAnswers()];
const trie = buildTrie(words.filter((w) => w.length <= Math.max(R, C)));
const seen = new Set(lib.grids.map((g) => g.map((w) => w[0]).sort().join(',')));
const end = Date.now() + Number(minutes) * 60_000;
let tries = 0;
while (lib.grids.length < N && Date.now() < end) {
  const f = fillGrid(createRng(`lib:${mode}:${R}x${C}:${lib.grids.length}:${tries++}:${Date.now()}`), { rows: R, cols: C, trie, width: 6, perState: 16, rowBudget: 1500 });
  if (!f || (mode === 'mixed' && f.filter((w) => w.word.length === 2).length > f.length * 0.38)) continue;
  const key = f.map((w) => w.word).sort().join(',');
  if (seen.has(key)) continue;
  seen.add(key);
  lib.grids.push(f.map((w) => [w.word, w.r, w.c, w.dir === 'across' ? 0 : 1, w.clueAt[0], w.clueAt[1], w.arrow]));
  writeFileSync(file, JSON.stringify(lib));
  console.log(`${mode} ${R}x${C}: ${lib.grids.length}/${N} (${tries} tries)`);
}
