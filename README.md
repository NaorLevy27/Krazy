# Krazy

עולם קטן של אתגרים. A puzzle PWA for iPhone: endless generated puzzles, daily duels, offline-first.

## Run

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # all packages
pnpm build        # apps/web/dist, ready for any static host
```

On iPhone: open the deployed URL in Safari, Share, "Add to Home Screen". Open it once online so everything is cached; after that it works offline.

## Layout

- `apps/web`: React + Vite PWA shell (screens, session runner, puzzle worker, game views)
- `packages/game-sdk`: the `GameModule` contract, seeded RNG, daily seeds, competition rules
- `packages/games/*`: one package per game, pure logic, no React (sudoku, wordle)
- `packages/lexicon`: Hebrew word data and final-letter handling
- `packages/storage`: progress persistence behind a `ProgressStore` interface
- `packages/ui`: the Krazy design system: tokens, components, decor, illustrations
- `tools/`: data build scripts

## Adding a game

1. `packages/games/<id>`: implement `GameModule` (generate, applyMove, isSolved, competition).
2. Register it in `apps/web/src/app/games.ts`.
3. Add its view in `apps/web/src/games/<id>` and map it in `apps/web/src/app/views.ts`.

## Credits

Hebrew word lists derived from [wordfreq](https://github.com/rspeer/wordfreq), CC BY-SA 4.0.
