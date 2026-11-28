/*
 * Prints sample puzzles with every clue and answer, the tier mix against the level's target
 * and the validation result: the editorial check before a change to the bank or library ships.
 *   tsx scripts/samples.ts [out.md]
 */
import { createRng, type Difficulty } from '@krazy/game-sdk';
import { writeFileSync } from 'node:fs';
import { cluesByAnswer, countTiers, crossword, MIX_BY_LEVEL, puzzleProblems, SUBJECTS, targetMix, TIER_NAME, type Subject, type Tier } from '../src/index';

const runs: [string, Difficulty, string][] = [
  ['דוגמה 1: קל/בינוני (רמה 2)', 2, 'sample-a'],
  ['דוגמה 2: בינוני/קשה (רמה 4)', 4, 'sample-b'],
  ['דוגמה 3: מומחה (רמה 5, Krazy)', 5, 'sample-c'],
];
const written = new Map([...cluesByAnswer()].map(([a, cs]) => [a, cs[0]!.written]));
let md = '';
for (const [title, d, seed] of runs) {
  const p = crossword.generate(createRng(seed), d);
  const mix = MIX_BY_LEVEL[d];
  md += `## ${title}\n\nיעד החלוקה ברמה הזו: קל ${mix.E * 100}% · בינוני ${mix.M * 100}% · קשה ${mix.H * 100}%\n\n`;
  const grid: string[] = [];
  for (let r = 0; r < p.rows; r++) {
    const row: string[] = [];
    for (let c = p.cols - 1; c >= 0; c--) {
      const i = r * p.cols + c;
      const clue = p.clueCells.find((x) => x.cell === i);
      row.push(p.solution[i] ? p.solution[i]! : clue ? (clue.entries.length > 1 ? '▣' : '■') : '·');
    }
    grid.push(row.join(' '));
  }
  md += '```\n' + grid.join('\n') + '\n```\n\n';
  md += '| # | כיוון | הגדרה | תשובה | רמה | תחום |\n|---|---|---|---|---|---|\n';
  for (const e of p.entries) md += `| ${e.number} | ${e.dir === 'across' ? 'מאוזן' : 'מאונך'} | ${e.clue} | ${written.get(e.answer) ?? e.answer} | ${TIER_NAME[e.tier as Tier]} | ${SUBJECTS[e.subject as Subject]} |\n`;
  const have = countTiers(p.entries.map((e) => e.tier as Tier)), want = targetMix(p.entries.length, d);
  md += `\n**חלוקה:** ${p.entries.length} הגדרות: קל ${have.E} (יעד ${want.E}), בינוני ${have.M} (יעד ${want.M}), קשה ${have.H} (יעד ${want.H}).  \n`;
  md += `**תחומים:** ${new Set(p.entries.map((e) => e.subject)).size} תחומים שונים.  \n`;
  const probs = puzzleProblems(p);
  md += `**בדיקת תקינות:** ${probs.length ? probs.join('; ') : 'כל המשבצות מלאות, כל ההצלבות תואמות, אין תשובות כפולות, ולכל משבצת הגדרה יש הגדרה אחת או שתיים.'}\n\n`;
}
const out = process.argv[2];
if (out) writeFileSync(out, md);
else console.log(md);
