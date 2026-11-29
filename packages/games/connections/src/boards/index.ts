import { HARD } from './hard';
import { KRAZY } from './krazy';
import { MEDIUM } from './medium';
import { MORE_BOARDS } from './more';
import type { Board } from './types';

/** Every hand-built board, for the levels מאתגר (3), קשה (4) and Krazy (5). */
export const BOARDS: readonly Board[] = [...MEDIUM, ...HARD, ...KRAZY, ...MORE_BOARDS];
