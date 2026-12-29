# The grid library

A full 10x10 arrowword (every square a letter or a clue) takes seconds of search, so grids are found offline.

1. `dump-words.ts` writes the words that have a clue: `mixed.txt`, `english.txt`, `info.json` (bundle with esbuild, run with node).
2. `gcc -O3 -march=native -ffast-math fill.c -o fill -lm`, then `./fill mixed.txt <minutes> <seed> > m.txt`. About thirty grids a minute.
3. `python3 select.py mixed <how many> m.txt` keeps a varied shelf: few two-letter words, few squares with two long clues, no word too often. Copy `mixed-10x10.json` to `src/library`.

The tests check every grid against the clue bank, so run them after changing clues.
