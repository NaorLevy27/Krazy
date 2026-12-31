# The grid library

A full 10x10 arrowword (every square a letter or a clue) takes seconds of search, so grids are found offline.

1. `dump-words.ts` writes the words that have a clue: `mixed.txt`, `english.txt`, `info.json` (bundle with esbuild, run with node). `bank.json` is every answer as `[answer, written, [[clue, tier, subject, religious 0|1]], friendly 0|1]`.
2. `gcc -O3 -march=native -ffast-math fill.c -o fill -lm`, then `./fill mixed.txt <minutes> <seed> > m.txt`. Feeding it only ~40 two-letter words keeps their share down.
3. `NAMES=3 python3 select.py mixed 30 .26 m*.txt` keeps the grids that pass: two-letter share, at most three names, no two answers from one line of `close.txt`. English: `PAIRS=1 python3 select.py english 30 .42 e*.txt`.
4. `python3 shelve.py mixed 30` deals them to the levels by how hard their answers can be clued, spreading each answer out. Copy `mixed-10x10.json` to `src/library`.
5. `npx tsx scripts/accept.ts [30|100]` shows what a player meets over a level: clue repeats, rating shares, two-letter share.

The tests hold the shelf to these goals, so run them after changing clues.

The first level has grids of its own, at the start of `mixed-10x10.json` (`first` says how many): run `fill` on the words without those in `names.txt` and with a clue of rating 1 or 2, keep about 45 two-letter words, then `first.py` picks thirty that share few answers.
