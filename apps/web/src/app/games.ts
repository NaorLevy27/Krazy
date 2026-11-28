import { GameRegistry } from '@krazy/game-sdk';
import { sudoku } from '@krazy/game-sudoku';
import { crossword } from '@krazy/game-crossword';
import { flow } from '@krazy/game-flow';
import { loops } from '@krazy/game-loops';
import { nonogram } from '@krazy/game-nonogram';
import { wordSearch } from '@krazy/game-word-search';
import { waterSort } from '@krazy/game-water-sort';
import { wordle } from '@krazy/game-wordle';
import { zip } from '@krazy/game-zip';

/** The one place a new game is plugged in. Shared by the UI thread and the puzzle worker. */
export const registry = new GameRegistry()
  .register(crossword)
  .register(sudoku)
  .register(wordle)
  .register(wordSearch)
  .register(zip)
  .register(flow)
  .register(loops)
  .register(waterSort)
  .register(nonogram);
