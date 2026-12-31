import { writeFileSync } from 'node:fs';
import { cluesByAnswer, friendlyAnswers, isReligious } from '../src/editorial';
// Every answer the editorial bank can clue, for select.py and shelve.py.
const friendly = friendlyAnswers();
const by = [...cluesByAnswer()];
writeFileSync('bank.json', JSON.stringify(by.map(([a, l]) => [a, l[0]!.written, l.map((c) => [c.clue, c.tier, c.subject, isReligious(c) ? 1 : 0]), friendly.has(a) ? 1 : 0])));
