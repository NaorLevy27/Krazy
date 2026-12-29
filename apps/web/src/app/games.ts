import { GameRegistry } from '@krazy/game-sdk';
import { sudoku } from '@krazy/game-sudoku';
import { bordle } from '@krazy/game-bordle';
import { connections } from '@krazy/game-connections';
import { crossword, englishCrossword } from '@krazy/game-crossword';
import { dartle } from '@krazy/game-dartle';
import { escapeRoom } from '@krazy/game-escape-room';
import { flow } from '@krazy/game-flow';
import { glance } from '@krazy/game-glance';
import { globle } from '@krazy/game-globle';
import { hangman } from '@krazy/game-hangman';
import { places } from '@krazy/game-places';
import { loops } from '@krazy/game-loops';
import { magicSquare } from '@krazy/game-magic-square';
import { magnitudle } from '@krazy/game-magnitudle';
import { nachshir, nachshirEnglish } from '@krazy/game-nachshir';
import { travle } from '@krazy/game-travle';
import { nonogram } from '@krazy/game-nonogram';
import { pairs } from '@krazy/game-pairs';
import { sequence } from '@krazy/game-sequence';
import { trivia } from '@krazy/game-trivia';
import { worldle } from '@krazy/game-worldle';
import { wordLadder } from '@krazy/game-word-ladder';
import { wordSearch } from '@krazy/game-word-search';
import { wordSquare } from '@krazy/game-word-square';
import { waterSort } from '@krazy/game-water-sort';
import { wordle } from '@krazy/game-wordle';
import { zip } from '@krazy/game-zip';

/** The one place a new game is plugged in. Shared by the UI thread and the puzzle worker. */
export const registry = new GameRegistry()
  .register(crossword)
  .register(englishCrossword)
  .register(connections)
  .register(sudoku)
  .register(wordle)
  .register(wordSearch)
  .register(wordLadder)
  .register(zip)
  .register(flow)
  .register(loops)
  .register(waterSort)
  .register(nonogram)
  .register(magicSquare)
  .register(wordSquare)
  .register(worldle)
  .register(globle)
  .register(bordle)
  .register(magnitudle)
  .register(dartle)
  .register(escapeRoom)
  .register(pairs)
  .register(glance)
  .register(sequence)
  .register(trivia)
  .register(nachshir)
  .register(nachshirEnglish)
  .register(travle)
  .register(hangman)
  .register(places);
