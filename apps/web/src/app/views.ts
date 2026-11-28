import type { GameId } from '@krazy/game-sdk';
import type { ComponentType } from 'react';
import { SudokuView } from '../games/sudoku/SudokuView';
import { FlowView } from '../games/flow/FlowView';
import { LoopsView } from '../games/loops/LoopsView';
import { NerdleView } from '../games/nerdle/NerdleView';
import { NonogramView } from '../games/nonogram/NonogramView';
import { QueensView } from '../games/queens/QueensView';
import { TangoView } from '../games/tango/TangoView';
import { WaterSortView } from '../games/water-sort/WaterSortView';
import { WordleView } from '../games/wordle/WordleView';
import { ZipView } from '../games/zip/ZipView';

export interface GameControls {
  undo(): void;
  canUndo: boolean;
  hint(): void;
  canHint: boolean;
}

export interface GameViewProps<TPuzzle, TState, TMove> {
  puzzle: TPuzzle;
  state: TState;
  onMove(move: TMove): void;
  disabled: boolean;
  solved: boolean;
  controls: GameControls;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyView = ComponentType<GameViewProps<any, any, any>>;

/** UI per game, kept apart from the logic packages so those stay React-free. */
export const views: Record<GameId, AnyView> = {
  sudoku: SudokuView,
  wordle: WordleView,
  queens: QueensView,
  tango: TangoView,
  zip: ZipView,
  flow: FlowView,
  loops: LoopsView,
  'water-sort': WaterSortView,
  nerdle: NerdleView,
  nonogram: NonogramView,
};
