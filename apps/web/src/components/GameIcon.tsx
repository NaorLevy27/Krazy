import type { GameId } from '@krazy/game-sdk';
import type { ReactNode } from 'react';

/*
 * One picture per game, drawn on a 48x48 tile in the app's own colours. Each shows the game's
 * board or its main move, so a row of games can be told apart at a glance.
 */

const ink = 'var(--chocolate)';
const rose = 'var(--dusty-rose)';
const blush = 'var(--blush)';
const paper = 'var(--icon-paper, #fffaf6)';
const sage = '#8FB3A0';
const gold = '#E8B86B';
const sky = '#8FAFCB';
const lilac = '#B39CD0';

const Tile = ({ x, y, s = 9, f, t }: { x: number; y: number; s?: number; f: string; t?: string }) => (
  <g>
    <rect x={x} y={y} width={s} height={s} rx={s * 0.24} fill={f} />
    {t && (
      <text x={x + s / 2} y={y + s * 0.77} textAnchor="middle" fontSize={s * 0.76} fontWeight="700" fill={ink}>
        {t}
      </text>
    )}
  </g>
);
const Line = ({ d, c = ink, w = 2.6 }: { d: string; c?: string; w?: number }) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;

const ART: Record<GameId, ReactNode> = {
  crossword: (
    <>
      <Tile x={9} y={9} s={14} f={blush} />
      <Tile x={25} y={9} s={14} f={paper} t="א" />
      <Tile x={9} y={25} s={14} f={paper} t="ב" />
      <Tile x={25} y={25} s={14} f={rose} />
      <Line d="M16 19v8m-3-3 3 3 3-3" w={2.2} />
    </>
  ),
  'english-crossword': (
    <>
      <Tile x={8} y={14} s={16} f={paper} t="A" />
      <Tile x={25} y={18} s={16} f={blush} t="א" />
      <Line d="M20 10c4-3 9-2 12 3m0-5v5h-5" w={2.2} c={rose} />
    </>
  ),
  places: (
    <>
      <circle cx="19" cy="22" r="11" fill={sky} />
      <path d="M12 17c4-2 6 1 9 0s4 3 1 5-5 1-6 5-6-3-4-10z" fill={sage} />
      <Tile x={26} y={22} s={16} f={paper} t="א" />
    </>
  ),
  hangman: (
    <>
      <circle cx="17" cy="14" r="6" fill={rose} />
      <circle cx="30" cy="12" r="6" fill={gold} />
      <Line d="M17 20l7 8M30 18l-6 10" w={1.4} />
      <circle cx="24" cy="31" r="3.4" fill={paper} />
      <Line d="M24 34v5" w={2.6} c={sky} />
      <Line d="M11 42h6M21 42h6M31 42h6" w={2.6} />
    </>
  ),
  connections: (
    <>
      {[gold, sage, sky, lilac].map((c, r) => (
        <rect key={c} x="9" y={9 + r * 8} width="30" height="6" rx="3" fill={c} />
      ))}
    </>
  ),
  sudoku: (
    <>
      <rect x="8" y="8" width="32" height="32" rx="6" fill={paper} stroke={ink} strokeWidth="2" />
      <Line d="M18.7 9v30M29.3 9v30M9 18.7h30M9 29.3h30" w={1.4} />
      <text x="24" y="27.6" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ink}>5</text>
      <rect x="30.5" y="9.7" width="8" height="8" rx="2" fill={rose} />
      <rect x="9.5" y="30.4" width="8" height="8" rx="2" fill={blush} />
    </>
  ),
  wordle: (
    <>
      {[ink, blush, paper].map((c, i) => <Tile key={i} x={30 - i * 11} y={13} s={10} f={c} />)}
      {[ink, ink, ink].map((c, i) => <Tile key={i} x={30 - i * 11} y={25} s={10} f={i === 1 ? rose : c} />)}
    </>
  ),
  'word-search': (
    <>
      <rect x="9" y="17" width="30" height="9" rx="4.5" fill={blush} transform="rotate(38 24 21.5)" />
      {['ש', 'ל', 'ו', 'מ', 'א', 'ב', 'ק', 'ר', 'ה'].map((t, i) => (
        <text key={i} x={36 - (i % 3) * 12} y={17 + Math.floor(i / 3) * 11} textAnchor="middle" fontSize="9" fontWeight="700" fill={ink}>{t}</text>
      ))}
    </>
  ),
  'word-ladder': (
    <>
      <Line d="M15 7v34M33 7v34" w={3} />
      <Line d="M15 14h18M15 34h18" w={3} c={rose} />
      <Line d="M15 24h18" w={3} c={gold} />
    </>
  ),
  zip: (
    <>
      <Line d="M12 36V14h12v20h12V12" w={7} c={blush} />
      <circle cx="12" cy="36" r="5" fill={ink} />
      <circle cx="36" cy="12" r="5" fill={rose} />
    </>
  ),
  flow: (
    <>
      <Line d="M11 12h16v13h10" w={5} c={rose} />
      <Line d="M11 36h14v-3" w={5} c={sky} />
      <circle cx="11" cy="12" r="4.4" fill={rose} /><circle cx="37" cy="25" r="4.4" fill={rose} />
      <circle cx="11" cy="36" r="4.4" fill={sky} /><circle cx="37" cy="37" r="4.4" fill={gold} />
    </>
  ),
  loops: (
    <>
      <rect x="11" y="11" width="26" height="26" rx="12" fill="none" stroke={rose} strokeWidth="4.5" />
      <Line d="M24 11v26" w={4.5} c={sage} />
    </>
  ),
  'water-sort': (
    <>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${9 + i * 11} 9)`}>
          <path d="M0 2v22a4.5 4.5 0 0 0 9 0V2" fill={paper} stroke={ink} strokeWidth="1.8" />
          <path d={`M1 ${[10, 16, 7][i]}h7v14a3.5 3.5 0 0 1-7 0z`} fill={[rose, sky, gold][i]} />
        </g>
      ))}
    </>
  ),
  nonogram: (
    <>
      {[0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0].map((on, i) => <Tile key={i} x={12 + (i % 4) * 7} y={15 + Math.floor(i / 4) * 7} s={6.2} f={on ? ink : blush} />)}
      <Line d="M15 9v2M22 8v3M29 8v3M36 9v2" w={1.8} c={rose} />
    </>
  ),
  'magic-square': (
    <>
      {['8', '1', '6', '3', '5', '7', '4', '9', '2'].map((t, i) => <Tile key={i} x={8.5 + (i % 3) * 10.6} y={8.5 + Math.floor(i / 3) * 10.6} s={9.8} f={i % 4 === 0 ? blush : paper} t={t} />)}
    </>
  ),
  'word-square': (
    <>
      {['ש', 'ל', 'ג', 'ל', 'ב', 'ן', 'ג', 'ן', 'ב'].map((t, i) => <Tile key={i} x={29.7 - (i % 3) * 10.6} y={8.5 + Math.floor(i / 3) * 10.6} s={9.8} f={i % 4 === 0 ? sage : paper} t={t} />)}
    </>
  ),
  worldle: <path d="M19 7c5 0 9 3 9 7l5 4-3 7 2 6-6 4-1 6-5-5-5-1 1-7-4-5 3-6z" fill={paper} />,
  globle: (
    <>
      <circle cx="24" cy="24" r="16" fill={sky} />
      <path d="M13 15c5-3 9 0 9 4s-5 4-5 8-5-1-7-3 0-7 3-9zM28 25c4-2 8 0 9 3-1 5-4 8-8 9-2-3-4-9-1-12z" fill={sage} />
      <circle cx="31" cy="15" r="4" fill={rose} />
    </>
  ),
  bordle: (
    <>
      <path d="M9 11h14l3 8-5 6 3 12H9z" fill={blush} />
      <path d="M26 11h13v26H27l-3-12 5-6z" fill={sage} />
      <Line d="M24.5 10l3 9-5 6 3 13" w={2} />
    </>
  ),
  magnitudle: (
    <>
      <circle cx="12" cy="33" r="3" fill={rose} /><circle cx="22" cy="30" r="6" fill={gold} />
      <circle cx="35" cy="21" r="10" fill={blush} stroke={ink} strokeWidth="2" />
    </>
  ),
  dartle: (
    <>
      <circle cx="22" cy="26" r="15" fill={paper} stroke={ink} strokeWidth="2" /><circle cx="22" cy="26" r="9" fill={blush} /><circle cx="22" cy="26" r="3.6" fill={rose} />
      <Line d="M23 25 38 10m-5 0h5v5" />
    </>
  ),
  'escape-room': (
    <>
      <rect x="13" y="8" width="22" height="33" rx="4" fill={paper} stroke={ink} strokeWidth="2.2" />
      <circle cx="30" cy="25" r="2" fill={rose} /><circle cx="21" cy="21" r="3.2" fill={ink} /><path d="M19.6 23h2.8l1.4 7h-5.6z" fill={ink} />
    </>
  ),
  pairs: (
    <>
      <rect x="9" y="13" width="16" height="22" rx="4" fill={rose} transform="rotate(-8 17 24)" />
      <rect x="23" y="13" width="16" height="22" rx="4" fill={paper} stroke={ink} strokeWidth="1.8" transform="rotate(8 31 24)" />
      <path d="M31 29c-5-3-4-8 0-6 4-2 5 3 0 6z" fill={rose} />
    </>
  ),
  glance: (
    <>
      <path d="M6 24c8-13 28-13 36 0-8 13-28 13-36 0z" fill={paper} stroke={ink} strokeWidth="2.2" />
      <circle cx="24" cy="24" r="7" fill={lilac} /><circle cx="24" cy="24" r="3" fill={ink} />
    </>
  ),
  sequence: (
    <>
      {[rose, gold, sage, sky].map((c, i) => <rect key={c} x={9 + (i % 2) * 16} y={9 + Math.floor(i / 2) * 16} width="14" height="14" rx="4" fill={c} opacity={i === 1 ? 1 : 0.55} />)}
      <circle cx="32" cy="16" r="3" fill={paper} />
    </>
  ),
  trivia: (
    <>
      <circle cx="24" cy="24" r="16" fill={gold} />
      <Line d="M19 19c0-7 11-7 10.5 0-.4 4-5.5 4-5.5 8.5" w={3.4} /><circle cx="24" cy="33.5" r="2.2" fill={ink} />
    </>
  ),
  nachshir: (
    <>
      <Line d="M18 34V13l17-4v21" w={3} /><circle cx="14" cy="34" r="5" fill={rose} /><circle cx="31" cy="30" r="5" fill={rose} />
    </>
  ),
  'nachshir-en': (
    <>
      <Line d="M18 34V13l17-4v21" w={3} /><circle cx="14" cy="34" r="5" fill={sky} /><circle cx="31" cy="30" r="5" fill={sky} />
      <text x="38" y="42" textAnchor="middle" fontSize="10" fontWeight="800" fill={ink}>A</text>
    </>
  ),
  travle: (
    <>
      <rect x="9" y="17" width="30" height="21" rx="5" fill={rose} /><path d="M19 17v-4a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v4" fill="none" stroke={ink} strokeWidth="2.4" />
      <path d="M9 25h30" stroke={ink} strokeWidth="2" /><rect x="21" y="22.5" width="6" height="6" rx="1.5" fill={gold} />
    </>
  ),
};

export function GameIcon({ id, size = 48 }: { id: GameId; size?: number }) {
  return (
    <svg className="game-icon" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect x="1" y="1" width="46" height="46" rx="14" fill="var(--icon-tile, #f3e4de)" />
      {ART[id] ?? <circle cx="24" cy="24" r="10" fill={rose} />}
    </svg>
  );
}
