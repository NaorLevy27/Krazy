import type { GameId } from '@krazy/game-sdk';
import type { ComponentType } from 'react';
import { SudokuView } from '../games/sudoku/SudokuView';
import { BordleView } from '../games/bordle/BordleView';
import { ConnectionsView } from '../games/connections/ConnectionsView';
import { CrosswordView } from '../games/crossword/CrosswordView';
import { DartleView } from '../games/dartle/DartleView';
import { EscapeRoomView } from '../games/escape-room/EscapeRoomView';
import { FlowView } from '../games/flow/FlowView';
import { GlanceView } from '../games/glance/GlanceView';
import { GlobleView } from '../games/globle/GlobleView';
import { HangmanView } from '../games/hangman/HangmanView';
import { PlacesView } from '../games/places/PlacesView';
import { PairsView } from '../games/pairs/PairsView';
import { SequenceView } from '../games/sequence/SequenceView';
import { TriviaView } from '../games/trivia/TriviaView';
import { WorldleView } from '../games/worldle/WorldleView';
import { LoopsView } from '../games/loops/LoopsView';
import { MagicSquareView } from '../games/magic-square/MagicSquareView';
import { MagnitudleView } from '../games/magnitudle/MagnitudleView';
import { NachshirView } from '../games/nachshir/NachshirView';
import { TravleView } from '../games/travle/TravleView';
import { NonogramView } from '../games/nonogram/NonogramView';
import { WaterSortView } from '../games/water-sort/WaterSortView';
import { WordleView } from '../games/wordle/WordleView';
import { WordLadderView } from '../games/word-ladder/WordLadderView';
import { WordSearchView } from '../games/word-search/WordSearchView';
import { WordSquareView } from '../games/word-square/WordSquareView';
import { ZipView } from '../games/zip/ZipView';

export interface GameControls {
  undo(): void;
  canUndo: boolean;
  hint(): void;
  canHint: boolean;
  /** A nudge the view writes itself (it knows the cursor); `reveal` is what 'show me' fills in after three. */
  showNudge?(text: (level: number) => string | null, reveal?: unknown, free?: boolean): void;
}

export interface GameViewProps<TPuzzle, TState, TMove> {
  puzzle: TPuzzle;
  state: TState;
  onMove(move: TMove): void;
  disabled: boolean;
  /** Finished, won or lost. */
  solved: boolean;
  won?: boolean;
  /** The rules are open: nothing timed may start or run yet. */
  paused?: boolean;
  controls: GameControls;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyView = ComponentType<GameViewProps<any, any, any>>;

/** UI per game, kept apart from the logic packages so those stay React-free. */
export const views: Record<GameId, AnyView> = {
  sudoku: SudokuView,
  crossword: CrosswordView,
  'english-crossword': CrosswordView,
  connections: ConnectionsView,
  wordle: WordleView,
  'word-search': WordSearchView,
  'word-ladder': WordLadderView,
  zip: ZipView,
  flow: FlowView,
  loops: LoopsView,
  'water-sort': WaterSortView,
  nonogram: NonogramView,
  'magic-square': MagicSquareView,
  'word-square': WordSquareView,
  worldle: WorldleView,
  globle: GlobleView,
  bordle: BordleView,
  magnitudle: MagnitudleView,
  dartle: DartleView,
  'escape-room': EscapeRoomView,
  pairs: PairsView,
  glance: GlanceView,
  sequence: SequenceView,
  trivia: TriviaView,
  nachshir: NachshirView,
  'nachshir-en': NachshirView,
  travle: TravleView,
  hangman: HangmanView,
  places: PlacesView,
};

/**
 * How long a game's own ending plays before the summary sheet comes up, when it has one:
 * Wordle turns its last row over (and, after a loss, the answer) first.
 */
export const ENDING_MS: Partial<Record<GameId, { win: number; loss: number }>> = {
  wordle: { win: 2700, loss: 4300 },
  // The splash, and the word turning over.
  hangman: { win: 1300, loss: 2600 },
  // The last answer stays marked a moment before the summary.
  trivia: { win: 1800, loss: 1800 },
};
