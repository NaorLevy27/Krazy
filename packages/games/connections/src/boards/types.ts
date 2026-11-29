/*
 * Hand-built boards for the harder levels. A board is designed as a whole: every group carries
 * words that seem to belong elsewhere, and "traps" are tempting links that are not groups.
 *
 * Authoring format, one line per group:
 *   [tier, 'group name', 'w1|w2|w3|w4', 'decoys']
 * where decoys are words of OTHER groups on the board that look as if they belong here
 * ('|'-separated, may be empty). A decoy marked '=' really does fit this group too, so only
 * elimination settles where it goes; unmarked ones only look the part.
 * Traps: 'name: w1|w2|w3|w4|w5', a tempting link across groups with five or more board words.
 */

export type Tier = 1 | 2 | 3 | 4;
export type BoardLevel = 3 | 4 | 5;

export interface BoardGroup {
  readonly name: string;
  readonly tier: Tier;
  readonly words: readonly string[];
  /** Words of other groups on the board that look as if they belong here. */
  readonly decoys: readonly string[];
  /** Of those, the ones that genuinely fit here as well: elimination decides. */
  readonly alsoFits: readonly string[];
}

export interface Trap {
  readonly name: string;
  readonly words: readonly string[];
}

export interface Board {
  readonly id: string;
  readonly level: BoardLevel;
  readonly groups: readonly BoardGroup[];
  readonly traps: readonly Trap[];
}

type GroupLine = readonly [Tier, string, string, string?];

const split = (s: string | undefined) =>
  (s ?? '')
    .split('|')
    .map((w) => w.trim())
    .filter(Boolean);

export function board(id: string, level: BoardLevel, lines: readonly GroupLine[], traps: readonly string[] = []): Board {
  return {
    id,
    level,
    groups: lines.map(([tier, name, words, decoys]) => {
      const all = split(decoys);
      return {
        tier,
        name,
        words: split(words),
        decoys: all.map((d) => d.replace(/^=/, '')),
        alsoFits: all.filter((d) => d.startsWith('=')).map((d) => d.slice(1)),
      };
    }),
    traps: traps.map((t) => {
      const at = t.indexOf(':');
      return { name: t.slice(0, at).trim(), words: split(t.slice(at + 1)) };
    }),
  };
}
