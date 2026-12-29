import { KIND_NAME, lettersOf, livesLeft, missesOf, openLetters, type HangmanMove, type HangmanPuzzle, type HangmanState } from '@krazy/game-hangman';
import type { GameViewProps } from '../../app/views';
import { GameTools } from '../shared/GameTools';
import { Balloons } from './Balloons';
import { HiddenWord, LetterBoard } from './LetterBoard';
import '../crossword/crossword.css';
import './hangman.css';

export function HangmanView({ puzzle, state, onMove, disabled, solved: finished, won, controls }: GameViewProps<HangmanPuzzle, HangmanState, HangmanMove>) {
  const open = openLetters(puzzle, state);
  const misses = missesOf(puzzle, state);
  const inWord = lettersOf(puzzle.word);
  const kind = finished || misses.length >= puzzle.kindAfter ? KIND_NAME[puzzle.kind] : null;
  return (
    <div className="pz hg">
      <p className="hg__kind">{kind ? <>קטגוריה: <b>{kind}</b></> : `הקטגוריה תתגלה אחרי ${puzzle.kindAfter} טעויות`}</p>
      <div className="pz__stage">
        <Balloons left={livesLeft(puzzle, state)} all={puzzle.lives} happy={Boolean(won)} />
      </div>
      <HiddenWord word={puzzle.word} open={open} over={finished} />
      <LetterBoard hit={new Set(inWord.filter((l) => open.has(l)))} miss={new Set(misses)} disabled={disabled} onPick={(letter) => onMove({ kind: 'guess', letter })} />
      <GameTools undo={false} controls={controls} />
    </div>
  );
}
