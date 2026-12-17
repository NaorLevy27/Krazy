/*
 * The old clue bank, gone over subject by subject (December 2026): every old line was kept
 * only after a check, rewritten, or removed. Same format as bank-h:
 * answer|clue|rating|kind|status|source|reason.
 */
import { ABBR } from './abbr';
import { IL } from './il';
import { LIT } from './lit';
import { MYTH } from './myth';
import { SOC } from './soc';
import { SPORT } from './sport';
import { FOOD } from './food';
import { GEN } from './gen';
import { HIST } from './hist';
import { ART } from './art';
import { JEWISH } from './jewish';
import { WORLD } from './world';
import { SCI } from './sci';
import { NATURE } from './nature';
import { BIBLE } from './bible';
import { LANG } from './lang';

export const CHECKED: readonly string[] = [IL, ABBR, MYTH, SOC, SPORT, LIT, FOOD, GEN, HIST, ART, JEWISH, WORLD, SCI, NATURE, BIBLE, LANG];
