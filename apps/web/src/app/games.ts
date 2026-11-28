import { GameRegistry } from '@krazy/game-sdk';
import { sudoku } from '@krazy/game-sudoku';
import { wordle } from '@krazy/game-wordle';

/** The one place a new game is plugged in. Shared by the UI thread and the puzzle worker. */
export const registry = new GameRegistry().register(sudoku).register(wordle);
