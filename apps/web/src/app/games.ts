import { GameRegistry } from '@krazy/game-sdk';
import { sudoku } from '@krazy/game-sudoku';
import { flow } from '@krazy/game-flow';
import { loops } from '@krazy/game-loops';
import { nerdle } from '@krazy/game-nerdle';
import { nonogram } from '@krazy/game-nonogram';
import { queens } from '@krazy/game-queens';
import { tango } from '@krazy/game-tango';
import { waterSort } from '@krazy/game-water-sort';
import { wordle } from '@krazy/game-wordle';
import { zip } from '@krazy/game-zip';

/** The one place a new game is plugged in. Shared by the UI thread and the puzzle worker. */
export const registry = new GameRegistry()
  .register(sudoku)
  .register(queens)
  .register(tango)
  .register(wordle)
  .register(zip)
  .register(flow)
  .register(loops)
  .register(waterSort)
  .register(nerdle)
  .register(nonogram);
