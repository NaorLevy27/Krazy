/*
 * Puzzle illustrations in pixels, in the Krazy palette: each a small grid where every
 * letter is a colour. Drawn as crisp SVG squares, so they cost nothing and work offline.
 */

const PAL: Record<string, string> = {
  c: '#76564E', // chocolate
  s: '#8C7068', // soft chocolate
  r: '#D99DA5', // rose
  k: '#B86E7B', // rose ink
  b: '#E9BFC2', // blush
  l: '#F6DFE0', // blush, light
  e: '#EFE3DD', // beige
  w: '#FFFFFF',
  g: '#EADBD4', // line
  y: '#F0CF8E', // gold
  m: '#9DBE9A', // sage
  t: '#9CC3D3', // sea
};

const cache = new Map<string, { fill: string; d: string }[]>();

function layers(art: string) {
  let hit = cache.get(art);
  if (hit) return hit;
  const rows = art.trim().split('\n').map((r) => r.trim());
  const by = new Map<string, string>();
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x]!;
      if (!PAL[ch]) { x++; continue; }
      const s = x;
      while (x < row.length && row[x] === ch) x++;
      by.set(ch, (by.get(ch) ?? '') + `M${s} ${y}h${x - s}v1h${s - x}z`);
    }
  });
  hit = [...by].map(([ch, d]) => ({ fill: PAL[ch]!, d }));
  cache.set(art, hit);
  return hit;
}

function Art({ art, size }: { art: string; size: number }) {
  const n = art.trim().split('\n')[0]!.trim().length;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" aria-hidden="true">
      {layers(art).map((l) => (
        <path key={l.fill} d={l.d} fill={l.fill} />
      ))}
    </svg>
  );
}

const SUDOKU = `
........................
.....llllllllllll.......
...llllllllllllllll.....
..llllllllllllllllll..y.
.lllcccccccccccccclll.y.
.lllcwwwwcwwwwcwwwclyyyy
.lllcwccwcwwwwcwccwcl.y.
.lllcwwcwcwwwwcwwcwcl.y.
.lllcwwcwcwwwwcwwcwcll..
.lllcccccccccccccccclll.
.lllcwwwwcwrrwcwwwwclll.
.lllcwwwwcwrrwcwwwwclll.
.lllcwwwwcwwwwcwwwwclll.
.lllcccccccccccccccclll.
.lllcwccwcwwwwcwccwclll.
.lllcwwcwcwwwwcwcwwclll.
.lllcwccwcwwwwcwccwcll..
.lllcccccccccccccccclk.k
..llllllllllllllllllkkkk
...llllllllllllllllllkk.
.....llllllllllllll...k.
........................
........................
........................`;

/** Featured-card art: a mini sudoku on a blush patch, with a heart and a sparkle. */
export function SudokuIllustration({ size = 150 }: { size?: number }) {
  return <Art art={SUDOKU} size={size} />;
}

export type CategoryArt = 'challenges' | 'logic' | 'spatial' | 'words' | 'numbers' | 'geography' | 'memory';

const CATS: Record<CategoryArt, string> = {
  challenges: `
................
.....bbbbbb..k..
....bwwwwwwb.k..
....bwrrrrwbkkk.
....bwrwwrwb.k..
....bwrwwrwb.k..
....bwrwwrwb....
....bwrwccwb....
....bwrwccwb....
....bwrwwcwb....
....bwrwwrwb....
....bwrrrrwb....
....bwwwwwwb....
.....bbbbbb.....
................
................`,
  geography: `
................
.....rrrrrr..kk.
...rrwwwwwwr.kk.
..rwwccwwwbwr...
..rwcccwwbwwwr..
.rwwwccwbwwwwr..
.rbbbbbbbbbbbr..
.rwwwwwcccwwwr..
.rwwwwwcccwwwr..
.rwwwwwbwccwwr..
..rwwwbwwwwwr...
..rwwbwwwwwwr...
...rrwwwwwrr....
.....rrrrrr.....
................
................`,
  logic: `
................
.gggggggggggggg.
.gwwwgwwwgwbbbg.
.gwwwgwwwgwbbbg.
.gwwwgwwwgwbbbg.
.gggggggggggggg.
.gwwwgrrrgwwwwg.
.gwwwgrrrgwwwwg.
.gwwwgrrrgwwwwg.
.gggggggggggggg.
.gbbbgwwwgwwwwg.
.gbbbgwwwgwwwwg.
.gbbbgwwwgwwwwg.
.gggggggggggggg.
................
................`,
  spatial: `
................
...........rrr..
..........rrrrr.
..........rrrrr.
.bbbbbbb...rrr..
.bbbbbbb........
.bbbbrrrrrrrr...
.bbbbrwwwwwwr...
.bbbbrwwwwwwr...
.bbbbrwwwwwwr...
.....rwwwwwwr...
.....rwwwwwwr...
.....rrrrrrrr...
................
................
................`,
  words: `
................
................
........bbbbbbbb
.ggggggggcbbbbcb
.gwwwwwgbbcbbbcb
.gwcccwgbbbcbcbb
.gwwwcwgbbcbcbbb
.gwwwcwgbcbbbcbb
.gwccccgbcbbbbcb
.gwwwwwgbbbbbbbb
.ggggggg........
................
................
................
................
................`,
  numbers: `
................
.gggggggggggggg.
.gwwwwwwwwwwwwg.
.gwccwwwwwwbbwg.
.gwccwwwwwwbbwg.
.gwwwwwwwwwwwwg.
.gwwwwwrrwwwwwg.
.gwwwwwrrwwwwwg.
.gwwwwwwwwwwwwg.
.gwbbwwwwwwccwg.
.gwbbwwwwwwccwg.
.gwwwwwwwwwwwwg.
.gggggggggggggg.
................
................
................`,
  memory: `
................
.bbbbbb.rrrrrrr.
.bbbbbb.rwwwwwr.
.bbbbbb.rwkwkwr.
.bbbbbb.rkkkkkr.
.bbbbbb.rkkkkkr.
.bbbbbb.rwkkkwr.
.bbbbbb.rwwkwwr.
.bbbbbb.rwwwwwr.
.bbbbbb.rwwwwwr.
.bbbbbb.rwwwwwr.
.bbbbbb.rrrrrrr.
................
................
................
................`,
};

/** Small square art for category cards. */
export function CategoryIllustration({ category, size = 56 }: { category: CategoryArt; size?: number }) {
  return <Art art={CATS[category] ?? CATS.logic} size={size} />;
}

const REWARD = `
................
.............k..
.......rr...kkk.
......rwwr...k..
.....rwwwwr.....
.rrrrwwwwwwrrrr.
.rwwwwwrrwwwwwr.
..rwwwwrrwwwwr..
...rwwwwwwwwr...
...rwwwwwwwwr...
..rwwwrrrrwwwr..
..rwwr....rwwr..
.rrr.......rrr..
................
.y..............
yyy.............`;

/** Reward art: a pixel star with a sparkle. */
export function RewardIllustration({ size = 64 }: { size?: number }) {
  return <Art art={REWARD} size={size} />;
}
